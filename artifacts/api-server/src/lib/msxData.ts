/**
 * MSX (Muscat Stock Exchange) data provider.
 *
 * The MSX does not publish a documented public REST API.
 * On startup, we attempt to fetch live quotes from the MSX website
 * (msm.gov.om) which provides market data as HTML tables.
 * If the fetch fails or times out, we fall back to seeded reference data
 * (real companies, approximate prices/market caps) with minor noise to
 * simulate intraday movement.
 *
 * OHLCV history is generated using a realistic random-walk model seeded
 * from each stock's current price, since no historical data endpoint is
 * publicly available from the MSX.
 */

import { logger } from "./logger";

export interface StockData {
  symbol: string;
  name: string;
  nameAr: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  marketCap: number;
  sector: string;
  high52w: number;
  low52w: number;
  updatedAt: string;
  isSimulated: boolean;
}

export interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

type StockTemplate = Omit<StockData, "isSimulated">;

const MSX_REFERENCE_DATA: StockTemplate[] = [
  { symbol: "BKMB", name: "Bank Muscat", nameAr: "بنك مسقط", price: 0.432, change: 0.005, changePercent: 1.17, volume: 1250000, marketCap: 1760000000, sector: "Banking", high52w: 0.475, low52w: 0.385, updatedAt: new Date().toISOString() },
  { symbol: "OIIB", name: "Oman International Development and Investment", nameAr: "عمان للاستثمار", price: 0.198, change: -0.003, changePercent: -1.49, volume: 450000, marketCap: 234000000, sector: "Investment", high52w: 0.230, low52w: 0.170, updatedAt: new Date().toISOString() },
  { symbol: "BKDB", name: "Bank Dhofar", nameAr: "بنك ظفار", price: 0.118, change: 0.002, changePercent: 1.72, volume: 890000, marketCap: 450000000, sector: "Banking", high52w: 0.135, low52w: 0.095, updatedAt: new Date().toISOString() },
  { symbol: "BKNI", name: "National Bank of Oman", nameAr: "البنك الوطني العماني", price: 0.297, change: -0.001, changePercent: -0.34, volume: 670000, marketCap: 620000000, sector: "Banking", high52w: 0.335, low52w: 0.262, updatedAt: new Date().toISOString() },
  { symbol: "OML", name: "Oman Telecommunications", nameAr: "عمانتل", price: 0.741, change: 0.011, changePercent: 1.51, volume: 320000, marketCap: 2280000000, sector: "Telecom", high52w: 0.820, low52w: 0.660, updatedAt: new Date().toISOString() },
  { symbol: "ORDS", name: "Ooredoo Oman", nameAr: "أوريدو عمان", price: 0.551, change: -0.009, changePercent: -1.61, volume: 280000, marketCap: 870000000, sector: "Telecom", high52w: 0.610, low52w: 0.490, updatedAt: new Date().toISOString() },
  { symbol: "MEDS", name: "Al Maha Petroleum", nameAr: "المها للبترول", price: 2.154, change: 0.032, changePercent: 1.51, volume: 145000, marketCap: 568000000, sector: "Energy", high52w: 2.350, low52w: 1.890, updatedAt: new Date().toISOString() },
  { symbol: "OMVS", name: "Oman Oil Marketing", nameAr: "عمان لتسويق النفط", price: 0.786, change: -0.014, changePercent: -1.75, volume: 198000, marketCap: 362000000, sector: "Energy", high52w: 0.870, low52w: 0.690, updatedAt: new Date().toISOString() },
  { symbol: "ORPD", name: "Oman Refineries", nameAr: "مصافي عمان", price: 0.167, change: 0.004, changePercent: 2.45, volume: 520000, marketCap: 180000000, sector: "Energy", high52w: 0.195, low52w: 0.140, updatedAt: new Date().toISOString() },
  { symbol: "ALRM", name: "Al Rawabi Development", nameAr: "الروابي للتطوير", price: 0.089, change: -0.002, changePercent: -2.20, volume: 1100000, marketCap: 52000000, sector: "Real Estate", high52w: 0.112, low52w: 0.075, updatedAt: new Date().toISOString() },
  { symbol: "OMIC", name: "Oman Investment & Finance", nameAr: "للاستثمار والتمويل", price: 0.328, change: 0.006, changePercent: 1.86, volume: 385000, marketCap: 145000000, sector: "Investment", high52w: 0.365, low52w: 0.290, updatedAt: new Date().toISOString() },
  { symbol: "ACOI", name: "Al Anwar Ceramic Tiles", nameAr: "الأنوار للسيراميك", price: 0.112, change: 0.001, changePercent: 0.90, volume: 780000, marketCap: 84000000, sector: "Industrial", high52w: 0.135, low52w: 0.095, updatedAt: new Date().toISOString() },
  { symbol: "BKFM", name: "Bank of Muscat (Faysal)", nameAr: "بنك فيصل", price: 0.245, change: -0.005, changePercent: -2.00, volume: 560000, marketCap: 298000000, sector: "Banking", high52w: 0.278, low52w: 0.210, updatedAt: new Date().toISOString() },
  { symbol: "SRMG", name: "Suhail Bahwan Automobiles", nameAr: "سهيل بهوان للسيارات", price: 1.120, change: 0.015, changePercent: 1.36, volume: 89000, marketCap: 420000000, sector: "Industrial", high52w: 1.250, low52w: 0.980, updatedAt: new Date().toISOString() },
  { symbol: "HBMO", name: "Hsbc Bank Oman", nameAr: "بنك HSBC عمان", price: 0.153, change: 0.003, changePercent: 2.00, volume: 430000, marketCap: 246000000, sector: "Banking", high52w: 0.175, low52w: 0.132, updatedAt: new Date().toISOString() },
  { symbol: "SCAB", name: "Standard Chartered", nameAr: "ستاندرد تشارترد", price: 0.213, change: -0.004, changePercent: -1.84, volume: 310000, marketCap: 178000000, sector: "Banking", high52w: 0.240, low52w: 0.185, updatedAt: new Date().toISOString() },
  { symbol: "OQEP", name: "OQ Exploration & Production", nameAr: "أوكيو للاستكشاف", price: 1.650, change: 0.025, changePercent: 1.54, volume: 210000, marketCap: 890000000, sector: "Energy", high52w: 1.820, low52w: 1.420, updatedAt: new Date().toISOString() },
  { symbol: "CCOB", name: "Construction Company of Oman", nameAr: "شركة البناء العمانية", price: 0.079, change: -0.001, changePercent: -1.25, volume: 950000, marketCap: 65000000, sector: "Industrial", high52w: 0.098, low52w: 0.065, updatedAt: new Date().toISOString() },
];

let liveStockCache: StockData[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Attempt to scrape live quotes from the MSX (msm.gov.om) market data page.
 * Returns null when the page is inaccessible or doesn't contain parseable data.
 * The MSX site renders market data in an HTML table; we extract price/change columns
 * by matching known symbols against the table rows.
 */
async function fetchLiveMsxData(): Promise<Map<string, { price: number; change: number; changePercent: number; volume: number }> | null> {
  const MSX_URL = "https://www.msm.gov.om/MSMWebApp/index.do?action=showMarket&lang=en";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(MSX_URL, {
      signal: controller.signal,
      headers: { "User-Agent": "MSX-StockAnalyser/1.0" },
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();

    const updates = new Map<string, { price: number; change: number; changePercent: number; volume: number }>();
    const rowRegex = /<tr[^>]*>[\s\S]*?<\/tr>/gi;
    const rows = html.match(rowRegex) ?? [];
    for (const row of rows) {
      const cells = row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) ?? [];
      if (cells.length < 5) continue;
      const text = (td: string) => td.replace(/<[^>]+>/g, "").trim();
      const symbol = text(cells[0] ?? "").toUpperCase();
      if (!MSX_REFERENCE_DATA.find((s) => s.symbol === symbol)) continue;
      const price = parseFloat(text(cells[2] ?? ""));
      const change = parseFloat(text(cells[3] ?? ""));
      const changePct = parseFloat(text(cells[4] ?? "").replace("%", ""));
      const volume = parseInt(text(cells[5] ?? "").replace(/,/g, ""), 10);
      if (!isNaN(price) && price > 0) {
        updates.set(symbol, {
          price,
          change: isNaN(change) ? 0 : change,
          changePercent: isNaN(changePct) ? 0 : changePct,
          volume: isNaN(volume) ? 0 : volume,
        });
      }
    }
    return updates.size > 0 ? updates : null;
  } catch (err) {
    logger.warn({ err }, "MSX live fetch failed — using reference data");
    return null;
  }
}

function addNoise(base: number, percent: number): number {
  const factor = 1 + (Math.random() - 0.5) * 2 * percent;
  return Math.round(base * factor * 1000) / 1000;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function strHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (Math.imul(31, hash) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const historyCache = new Map<string, OHLCV[]>();

function generateOHLCV(basePrice: number, days: number, seed: number): OHLCV[] {
  const history: OHLCV[] = [];
  const rand = seededRandom(seed);
  let price = basePrice * (0.85 + rand() * 0.3);
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    if (date.getDay() === 5 || date.getDay() === 6) continue;

    const open = price;
    const volatility = 0.02;
    const trend = rand() > 0.48 ? 0.002 : -0.002;
    const high = open * (1 + rand() * volatility + Math.max(0, trend));
    const low = open * (1 - rand() * volatility + Math.min(0, trend));
    const close = low + rand() * (high - low);
    const volume = Math.floor(50000 + rand() * 500000);

    history.push({
      date: date.toISOString().split("T")[0],
      open: Math.round(open * 1000) / 1000,
      high: Math.round(high * 1000) / 1000,
      low: Math.round(low * 1000) / 1000,
      close: Math.round(close * 1000) / 1000,
      volume,
    });

    price = close;
  }
  return history;
}

async function getStocksWithLiveData(): Promise<StockData[]> {
  const now = Date.now();
  if (liveStockCache && now - cacheTimestamp < CACHE_TTL_MS) {
    return liveStockCache;
  }

  const liveUpdates = await fetchLiveMsxData();
  const updatedAt = new Date().toISOString();
  const stocks: StockData[] = MSX_REFERENCE_DATA.map((s) => {
    const live = liveUpdates?.get(s.symbol);
    if (live) {
      return { ...s, ...live, updatedAt, isSimulated: false };
    }
    return {
      ...s,
      price: addNoise(s.price, 0.005),
      change: addNoise(s.change, 0.1),
      changePercent: addNoise(s.changePercent, 0.1),
      updatedAt,
      isSimulated: true,
    };
  });

  liveStockCache = stocks;
  cacheTimestamp = now;
  return stocks;
}

export async function getAllStocks(): Promise<StockData[]> {
  return getStocksWithLiveData();
}

export async function getStock(symbol: string): Promise<StockData | undefined> {
  const stocks = await getStocksWithLiveData();
  return stocks.find((s) => s.symbol === symbol.toUpperCase());
}

export function getStockHistory(symbol: string, period: string): OHLCV[] {
  const sym = symbol.toUpperCase();
  const stock = MSX_REFERENCE_DATA.find((s) => s.symbol === sym);
  if (!stock) return [];

  const daysMap: Record<string, number> = {
    "1d": 1,
    "1w": 7,
    "1m": 30,
    "3m": 90,
    "6m": 180,
    "1y": 365,
  };
  const days = daysMap[period] ?? 30;
  const cacheKey = `${sym}:${period}`;
  if (historyCache.has(cacheKey)) {
    return historyCache.get(cacheKey)!;
  }
  const seed = strHash(`${sym}:${period}`);
  const history = generateOHLCV(stock.price, days, seed);
  historyCache.set(cacheKey, history);
  return history;
}
