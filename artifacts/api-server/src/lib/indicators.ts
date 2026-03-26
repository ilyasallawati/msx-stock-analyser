import { OHLCV } from "./msxData";

export interface RSIPoint { date: string; value: number }
export interface MACDPoint { date: string; macd: number; signal: number; histogram: number }
export interface SMAPoint { date: string; value: number }
export interface BBPoint { date: string; upper: number; middle: number; lower: number }
export interface VolumeBarPoint { date: string; volume: number; direction: "up" | "down" }

function calcSMA(prices: number[], period: number): (number | null)[] {
  return prices.map((_, i) => {
    if (i < period - 1) return null;
    const slice = prices.slice(i - period + 1, i + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
  });
}

function calcEMA(prices: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const result: (number | null)[] = [];
  let ema: number | null = null;

  for (let i = 0; i < prices.length; i++) {
    if (i < period - 1) {
      result.push(null);
    } else if (i === period - 1) {
      ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result.push(ema);
    } else {
      ema = prices[i] * k + (ema as number) * (1 - k);
      result.push(ema);
    }
  }
  return result;
}

export function computeRSI(history: OHLCV[], period = 14): RSIPoint[] {
  const closes = history.map((h) => h.close);
  const gains: number[] = [];
  const losses: number[] = [];

  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    gains.push(Math.max(0, diff));
    losses.push(Math.max(0, -diff));
  }

  const result: RSIPoint[] = [];

  for (let i = period - 1; i < gains.length; i++) {
    const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
    const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);
    result.push({
      date: history[i + 1].date,
      value: Math.round(rsi * 100) / 100,
    });
  }
  return result;
}

export function computeMACD(history: OHLCV[]): MACDPoint[] {
  const closes = history.map((h) => h.close);
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);

  const macdLine: (number | null)[] = ema12.map((e12, i) => {
    const e26 = ema26[i];
    return e12 !== null && e26 !== null ? e12 - e26 : null;
  });

  const macdValues = macdLine.filter((v): v is number => v !== null);
  const signalEMA = calcEMA(macdValues, 9);

  const result: MACDPoint[] = [];
  let macdIdx = 0;

  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] === null) continue;
    const sigIdx = macdIdx - (macdValues.length - signalEMA.length);
    const signal = sigIdx >= 0 ? signalEMA[sigIdx] : null;

    if (signal !== null) {
      const macdVal = macdLine[i] as number;
      result.push({
        date: history[i].date,
        macd: Math.round(macdVal * 10000) / 10000,
        signal: Math.round(signal * 10000) / 10000,
        histogram: Math.round((macdVal - signal) * 10000) / 10000,
      });
    }
    macdIdx++;
  }
  return result;
}

export function computeSMA(history: OHLCV[], period: number): SMAPoint[] {
  const closes = history.map((h) => h.close);
  const smas = calcSMA(closes, period);
  return smas
    .map((v, i) => (v !== null ? { date: history[i].date, value: Math.round(v * 1000) / 1000 } : null))
    .filter((v): v is SMAPoint => v !== null);
}

export function computeEMA(history: OHLCV[], period: number): SMAPoint[] {
  const closes = history.map((h) => h.close);
  const emas = calcEMA(closes, period);
  return emas
    .map((v, i) => (v !== null ? { date: history[i].date, value: Math.round(v * 1000) / 1000 } : null))
    .filter((v): v is SMAPoint => v !== null);
}

export function computeBollingerBands(history: OHLCV[], period = 20, multiplier = 2): BBPoint[] {
  const closes = history.map((h) => h.close);
  const smas = calcSMA(closes, period);

  return smas
    .map((sma, i) => {
      if (sma === null) return null;
      const slice = closes.slice(i - period + 1, i + 1);
      const mean = sma;
      const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
      const stdDev = Math.sqrt(variance);
      return {
        date: history[i].date,
        upper: Math.round((sma + multiplier * stdDev) * 1000) / 1000,
        middle: Math.round(sma * 1000) / 1000,
        lower: Math.round((sma - multiplier * stdDev) * 1000) / 1000,
      };
    })
    .filter((v): v is BBPoint => v !== null);
}

export function computeVolumeBars(history: OHLCV[]): VolumeBarPoint[] {
  return history.map((bar, i) => ({
    date: bar.date,
    volume: bar.volume,
    direction: i === 0 || bar.close >= (history[i - 1]?.close ?? bar.close) ? "up" : "down",
  }));
}

export function getCurrentSignals(history: OHLCV[]) {
  const rsi = computeRSI(history);
  const macd = computeMACD(history);
  const sma20 = computeSMA(history, 20);
  const sma50 = computeSMA(history, 50);
  const bb = computeBollingerBands(history);

  const lastRSI = rsi[rsi.length - 1]?.value ?? 50;
  const lastMACD = macd[macd.length - 1];
  const lastPrice = history[history.length - 1]?.close ?? 0;
  const lastSMA20 = sma20[sma20.length - 1]?.value;
  const lastSMA50 = sma50[sma50.length - 1]?.value;
  const lastBB = bb[bb.length - 1];

  const macdSignal = !lastMACD
    ? "neutral"
    : lastMACD.histogram > 0
      ? "bullish"
      : "bearish";

  const trendSignal =
    lastSMA20 && lastSMA50
      ? lastPrice > lastSMA20 && lastSMA20 > lastSMA50
        ? "uptrend"
        : lastPrice < lastSMA20 && lastSMA20 < lastSMA50
          ? "downtrend"
          : "sideways"
      : "sideways";

  const bbSignal = !lastBB
    ? "neutral"
    : lastPrice > lastBB.upper
      ? "overbought"
      : lastPrice < lastBB.lower
        ? "oversold"
        : "neutral";

  return {
    rsi: Math.round(lastRSI * 100) / 100,
    macdSignal,
    trendSignal,
    bbSignal,
  };
}
