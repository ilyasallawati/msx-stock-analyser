import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { getAllStocks, getStock, getStockHistory } from "../lib/msxData";
import { getNews } from "../lib/newsData";
import { getCurrentSignals } from "../lib/indicators";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 min

async function generateRecommendation(symbol: string) {
  const cached = cache.get(symbol);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data;
  }

  const stock = getStock(symbol);
  if (!stock) return null;

  const history = getStockHistory(symbol, "3m");
  const signals = getCurrentSignals(history);
  const news = getNews(10);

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
- signal: "buy", "hold", or "sell"
- confidence: 0-100 (integer)
- rationale: 2-3 sentences explaining the recommendation
- technicalSummary: 1 sentence summarising technical indicators
- newsSentiment: 1 sentence on news impact
- priceTarget: a realistic price target in OMR (number)
- riskLevel: "low", "medium", or "high"

Return ONLY valid JSON, no markdown formatting.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    const result = {
      symbol,
      stockName: stock.name,
      signal: parsed.signal || "hold",
      confidence: parsed.confidence || 50,
      rationale: parsed.rationale || "Insufficient data for analysis.",
      technicalSummary: parsed.technicalSummary || "Technical indicators are mixed.",
      newsSentiment: parsed.newsSentiment || "Neutral news impact.",
      priceTarget: parsed.priceTarget || null,
      riskLevel: parsed.riskLevel || "medium",
      generatedAt: new Date().toISOString(),
    };

    cache.set(symbol, { data: result, ts: Date.now() });
    return result;
  } catch (err) {
    logger.error({ err, symbol }, "Error generating recommendation");
    const fallback = {
      symbol,
      stockName: stock.name,
      signal: "hold",
      confidence: 40,
      rationale: "Analysis temporarily unavailable. Based on current technicals, a cautious hold position is advised.",
      technicalSummary: `RSI at ${signals.rsi.toFixed(0)}, trend is ${signals.trendSignal}.`,
      newsSentiment: "Regional news shows mixed signals for the sector.",
      priceTarget: stock.price,
      riskLevel: "medium",
      generatedAt: new Date().toISOString(),
    };
    cache.set(symbol, { data: fallback, ts: Date.now() });
    return fallback;
  }
}

router.get("/recommendations", async (_req, res) => {
  try {
    const stocks = getAllStocks().slice(0, 8);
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
