import { Router, type IRouter } from "express";
import { getAllStocks, getStock, getStockHistory } from "../lib/msxData";
import { computeRSI, computeMACD, computeSMA, computeEMA, computeBollingerBands, computeVolumeBars, getCurrentSignals } from "../lib/indicators";

const router: IRouter = Router();

const VALID_PERIODS = new Set(["1d", "1w", "1m", "3m", "6m", "1y"]);

function parsePeriod(raw: unknown, defaultPeriod: string): string {
  if (typeof raw === "string" && VALID_PERIODS.has(raw)) return raw;
  return defaultPeriod;
}

router.get("/stocks", async (_req, res) => {
  const stocks = await getAllStocks();
  res.json(stocks);
});

router.get("/stocks/:symbol", async (req, res) => {
  const { symbol } = req.params;
  const period = parsePeriod(req.query.period, "1m");
  const stock = await getStock(symbol);

  if (!stock) {
    res.status(404).json({ error: "Stock not found" });
    return;
  }

  const history = getStockHistory(symbol, period);
  res.json({ stock, history });
});

router.get("/stocks/:symbol/indicators", async (req, res) => {
  const { symbol } = req.params;
  const period = parsePeriod(req.query.period, "3m");
  const stock = await getStock(symbol);

  if (!stock) {
    res.status(404).json({ error: "Stock not found" });
    return;
  }

  const history = getStockHistory(symbol, period);

  const rsi = computeRSI(history);
  const macd = computeMACD(history);
  const sma20 = computeSMA(history, 20);
  const sma50 = computeSMA(history, 50);
  const ema20 = computeEMA(history, 20);
  const ema50 = computeEMA(history, 50);
  const sma200 = computeSMA(history, 200);
  const ema200 = computeEMA(history, 200);
  const volumeBars = computeVolumeBars(history);
  const bollingerBands = computeBollingerBands(history);
  const currentSignals = getCurrentSignals(history);

  res.json({
    symbol,
    rsi,
    macd,
    sma20,
    sma50,
    ema20,
    ema50,
    sma200,
    ema200,
    volumeBars,
    bollingerBands,
    currentSignals,
  });
});

export default router;
