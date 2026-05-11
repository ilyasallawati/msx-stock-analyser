import { Router, type IRouter } from "express";
import { getAllStocks, getStock, getStockHistory } from "../lib/msxData";
import { fetchLiveNews } from "../lib/newsData";
import { getCurrentSignals } from "../lib/indicators";
import { logger } from "../lib/logger";
import { db } from "@workspace/db";
import { recommendationsCacheTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 min

const aiMetrics = {
  totalRequests: 0,
  successCount: 0,
  jsonParseFailures: 0,
  integrationUnavailable: 0,
  errorFallbacks: 0,
};

const VALID_SIGNALS = new Set(["buy", "hold", "sell"]);
const VALID_RISK_LEVELS = new Set(["low", "medium", "high"]);

function normalizeSignal(val: unknown): "buy" | "hold" | "sell" {
  if (typeof val === "string" && VALID_SIGNALS.has(val.toLowerCase())) {
    return val.toLowerCase() as "buy" | "hold" | "sell";
  }
  return "hold";
}

function normalizeRiskLevel(val: unknown): "low" | "medium" | "high" {
  if (typeof val === "string" && VALID_RISK_LEVELS.has(val.toLowerCase())) {
    return val.toLowerCase() as "low" | "medium" | "high";
  }
  return "medium";
}

function normalizePriceTarget(val: unknown): number | null {
  if (typeof val === "number" && isFinite(val) && val > 0) return val;
  return null;
}

type SignalResult = ReturnType<typeof getCurrentSignals>;
type StockData = Awaited<ReturnType<typeof getStock>>;

function buildHeuristicRecommendation(symbol: string, stock: NonNullable<StockData>, signals: SignalResult) {
  const bullish = (signals.macdSignal === "bullish" ? 1 : 0)
    + (signals.trendSignal === "uptrend" ? 1 : 0)
    + (signals.bbSignal === "oversold" ? 1 : 0)
    + (signals.rsi < 40 ? 1 : 0);
  const bearish = (signals.macdSignal === "bearish" ? 1 : 0)
    + (signals.trendSignal === "downtrend" ? 1 : 0)
    + (signals.bbSignal === "overbought" ? 1 : 0)
    + (signals.rsi > 65 ? 1 : 0);

  const signal: "buy" | "hold" | "sell" = bullish >= 3 ? "buy" : bearish >= 3 ? "sell" : "hold";
  const confidence = 45 + Math.abs(bullish - bearish) * 8;

  return {
    symbol,
    stockName: stock.name,
    signal,
    confidence: Math.min(85, confidence),
    rationale: `Heuristic analysis based on technical indicators. RSI at ${signals.rsi.toFixed(1)}, trend is ${signals.trendSignal}, MACD is ${signals.macdSignal}.`,
    technicalSummary: `RSI ${signals.rsi.toFixed(1)} with ${signals.trendSignal} trend and ${signals.macdSignal} MACD momentum.`,
    newsSentiment: "AI recommendation unavailable — heuristic signal based on technicals only.",
    priceTarget: null as number | null,
    riskLevel: (signals.rsi > 70 || signals.rsi < 30 ? "high" : "medium") as "low" | "medium" | "high",
    generatedAt: new Date().toISOString(),
  };
}

async function generateRecommendation(symbol: string) {
  const now = new Date();

  const cached = await db
    .select()
    .from(recommendationsCacheTable)
    .where(eq(recommendationsCacheTable.symbol, symbol))
    .limit(1)
    .catch(() => []);

  if (cached.length > 0 && cached[0].expiresAt > now) {
    return cached[0].data;
  }

  const stock = await getStock(symbol);
  if (!stock) return null;

  const history = getStockHistory(symbol, "3m");
  const signals = getCurrentSignals(history);
  const news = await fetchLiveNews();

  const newsContext = news
    .filter((n) => n.relevance === "high")
    .slice(0, 5)
    .map((n) => `- ${n.title} (${n.sentiment}, ${n.category})`)
    .join("\n");

  const prompt = `You are an expert financial analyst specialising in the Muscat Stock Exchange (MSX) in Oman.

Stock: ${stock.name} (${stock.symbol})
Sector: ${stock.sector}
Current Price: ${stock.price} OMR
52W High: ${stock.high52w} OMR  
52W Low: ${stock.low52w} OMR
Price Change Today: ${stock.changePercent > 0 ? "+" : ""}${stock.changePercent.toFixed(2)}%

Technical Signals:
- RSI: ${signals.rsi} (${signals.rsi > 70 ? "overbought" : signals.rsi < 30 ? "oversold" : "neutral"})
- MACD Signal: ${signals.macdSignal}
- Trend: ${signals.trendSignal}
- Bollinger Bands: ${signals.bbSignal}

Recent Geopolitical & Economic News:
${newsContext}

Based on the technical analysis and geopolitical context, provide a stock recommendation as JSON with:
- signal: exactly "buy", "hold", or "sell" (one of these three only)
- confidence: 0-100 (integer)
- rationale: 2-3 sentences explaining the recommendation
- technicalSummary: 1 sentence summarising technical indicators
- newsSentiment: 1 sentence on news impact
- priceTarget: a realistic price target in OMR (number) or null
- riskLevel: exactly "low", "medium", or "high" (one of these three only)

Return ONLY valid JSON, no markdown formatting.`;

  const expiresAt = new Date(Date.now() + CACHE_TTL_MS);

  try {
    let openai: typeof import("@workspace/integrations-openai-ai-server")["openai"];
    aiMetrics.totalRequests++;
    try {
      openai = (await import("@workspace/integrations-openai-ai-server")).openai;
    } catch {
      aiMetrics.integrationUnavailable++;
      logger.error({ symbol, aiMetrics }, "OpenAI integration not available — returning heuristic recommendation");
      return buildHeuristicRecommendation(symbol, stock, signals);
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    const content = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(content);
    } catch {
      aiMetrics.jsonParseFailures++;
      logger.error({ symbol, content, aiMetrics }, "Failed to parse AI response as JSON — using default field values");
    }

    const result = {
      symbol,
      stockName: stock.name,
      signal: normalizeSignal(parsed.signal),
      confidence: typeof parsed.confidence === "number" && parsed.confidence >= 0 && parsed.confidence <= 100
        ? Math.round(parsed.confidence)
        : 50,
      rationale: typeof parsed.rationale === "string" ? parsed.rationale : "Insufficient data for analysis.",
      technicalSummary: typeof parsed.technicalSummary === "string" ? parsed.technicalSummary : "Technical indicators are mixed.",
      newsSentiment: typeof parsed.newsSentiment === "string" ? parsed.newsSentiment : "Neutral news impact.",
      priceTarget: normalizePriceTarget(parsed.priceTarget),
      riskLevel: normalizeRiskLevel(parsed.riskLevel),
      generatedAt: now.toISOString(),
    };

    aiMetrics.successCount++;
    await db
      .insert(recommendationsCacheTable)
      .values({ symbol, data: result, expiresAt })
      .onConflictDoUpdate({
        target: recommendationsCacheTable.symbol,
        set: { data: result, generatedAt: now, expiresAt },
      })
      .catch((err) => logger.error({ err }, "Failed to write recommendation to DB cache"));

    return result;
  } catch (err) {
    aiMetrics.errorFallbacks++;
    logger.error({ err, symbol, aiMetrics }, "Error generating AI recommendation — serving generic fallback");
    const fallback = {
      symbol,
      stockName: stock.name,
      signal: "hold" as const,
      confidence: 40,
      rationale: "Analysis temporarily unavailable. Based on current technicals, a cautious hold position is advised.",
      technicalSummary: `RSI at ${signals.rsi.toFixed(0)}, trend is ${signals.trendSignal}.`,
      newsSentiment: "Regional news shows mixed signals for the sector.",
      priceTarget: null,
      riskLevel: "medium" as const,
      generatedAt: now.toISOString(),
    };

    await db
      .insert(recommendationsCacheTable)
      .values({ symbol, data: fallback, expiresAt })
      .onConflictDoUpdate({
        target: recommendationsCacheTable.symbol,
        set: { data: fallback, generatedAt: now, expiresAt },
      })
      .catch((err) => logger.warn({ err, symbol }, "Failed to write fallback recommendation to DB cache"));

    return fallback;
  }
}

router.get("/recommendations", async (_req, res) => {
  try {
    const now = new Date();
    type CacheRow = typeof recommendationsCacheTable.$inferSelect;
    const allCached: CacheRow[] = await db
      .select()
      .from(recommendationsCacheTable)
      .catch(() => [] as CacheRow[]);

    const validCached = allCached.filter((r) => r.expiresAt > now).map((r) => r.data);

    if (validCached.length > 0) {
      res.json(validCached);
      generateFreshRecommendationsInBackground().catch((err) => {
        logger.warn({ err }, "Background recommendations refresh failed");
      });
      return;
    }

    const stocks = await getAllStocks();
    const results = await Promise.allSettled(stocks.map((s) => generateRecommendation(s.symbol)));
    const recommendations = results
      .map((r) => (r.status === "fulfilled" ? r.value : null))
      .filter(Boolean);
    res.json(recommendations);
  } catch (err) {
    logger.error({ err }, "Error fetching recommendations");
    res.status(500).json({ error: "Failed to generate recommendations" });
  }
});

let isGeneratingBackground = false;
async function generateFreshRecommendationsInBackground(): Promise<void> {
  if (isGeneratingBackground) return;
  isGeneratingBackground = true;
  try {
    const now = new Date();
    type CacheRow2 = typeof recommendationsCacheTable.$inferSelect;
    const allCached: CacheRow2[] = await db
      .select()
      .from(recommendationsCacheTable)
      .catch(() => [] as CacheRow2[]);
    const stale = allCached.filter((r) => r.expiresAt <= now);
    if (stale.length === 0) return;
    await Promise.allSettled(stale.map((r) => generateRecommendation(r.symbol)));
    logger.info({ count: stale.length }, "Background recommendations refresh complete");
  } finally {
    isGeneratingBackground = false;
  }
}

router.get("/recommendations/health", async (_req, res) => {
  res.json({
    status: "ok",
    model: "gpt-4o-mini",
    aiMetrics,
  });
});

router.delete("/recommendations/cache", async (_req, res) => {
  try {
    await db.delete(recommendationsCacheTable);
    logger.info({ aiMetrics }, "Recommendations cache cleared via admin endpoint");
    res.json({ message: "Recommendations cache cleared. Fresh AI signals will be generated on next request." });
  } catch (err) {
    logger.error({ err }, "Failed to clear recommendations cache");
    res.status(500).json({ error: "Failed to clear cache" });
  }
});

router.get("/recommendations/:symbol", async (req, res) => {
  const { symbol } = req.params;
  try {
    const recommendation = await generateRecommendation(symbol.toUpperCase());
    if (!recommendation) {
      res.status(404).json({ error: "Stock not found" });
      return;
    }
    res.json(recommendation);
  } catch (err) {
    logger.error({ err, symbol }, "Error fetching recommendation");
    res.status(500).json({ error: "Failed to generate recommendation" });
  }
});

export default router;
