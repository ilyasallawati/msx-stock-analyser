/**
 * MSX (Muscat Stock Exchange) data provider.
 *
 * Fetches live/delayed market data from the official MSX website (msx.om)
 * via the undocumented internal JSON API used by the market-watch-custom.aspx page.
 *
 * Endpoint: POST https://www.msx.om/APIPage.aspx/GetPageData
 * - Requires a session cookie obtained via a GET on the market watch page
 * - Response is ASP.NET PageMethod JSON: { d: "<jsonstring>|<sort_suffix>" }
 * - The inner JSON contains { Status, Data: [{ MarketList: [stock, ...] }] }
 * - Prices are delayed ~15 minutes during market hours
 *
 * Falls back to seeded reference data when the fetch fails (dev environment
 * DNS blocks msx.om; production can reach it).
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
  { symbol: "BKMB", name: "Bank Muscat", nameAr: "بنك مسقط", price: 0.460, change: 0.002, changePercent: 0.44, volume: 33237089, marketCap: 1760000000, sector: "Banking", high52w: 0.515, low52w: 0.391, updatedAt: new Date().toISOString() },
  { symbol: "BKDB", name: "Bank Dhofar", nameAr: "بنك ظفار", price: 0.210, change: -0.005, changePercent: -2.33, volume: 2790820, marketCap: 450000000, sector: "Banking", high52w: 0.235, low52w: 0.178, updatedAt: new Date().toISOString() },
  { symbol: "BKSB", name: "Sohar International Bank", nameAr: "بنك صحار الدولي", price: 0.232, change: 0.000, changePercent: 0.00, volume: 46006748, marketCap: 620000000, sector: "Banking", high52w: 0.260, low52w: 0.197, updatedAt: new Date().toISOString() },
  { symbol: "NBOB", name: "National Bank of Oman", nameAr: "البنك الوطني العماني", price: 0.420, change: 0.002, changePercent: 0.48, volume: 10644, marketCap: 580000000, sector: "Banking", high52w: 0.470, low52w: 0.357, updatedAt: new Date().toISOString() },
  { symbol: "BKNZ", name: "Bank Nizwa", nameAr: "بنك نزوى", price: 0.149, change: -0.001, changePercent: -0.67, volume: 192874, marketCap: 198000000, sector: "Banking", high52w: 0.167, low52w: 0.127, updatedAt: new Date().toISOString() },
  { symbol: "OTEL", name: "Oman Telecommunications", nameAr: "العمانية للاتصالات", price: 1.469, change: -0.010, changePercent: -0.68, volume: 3130596, marketCap: 2280000000, sector: "Telecom", high52w: 1.645, low52w: 1.249, updatedAt: new Date().toISOString() },
  { symbol: "ORDS", name: "Ooredoo Oman", nameAr: "أُريدو", price: 0.363, change: -0.002, changePercent: -0.55, volume: 43750, marketCap: 870000000, sector: "Telecom", high52w: 0.407, low52w: 0.309, updatedAt: new Date().toISOString() },
  { symbol: "OQEP", name: "OQ Exploration & Production", nameAr: "أوكيو للاستكشاف والإنتاج", price: 0.507, change: -0.003, changePercent: -0.59, volume: 8752521, marketCap: 890000000, sector: "Energy", high52w: 0.568, low52w: 0.431, updatedAt: new Date().toISOString() },
  { symbol: "OQGN", name: "OQ Gas Networks", nameAr: "أوكيو لشبكات الغاز", price: 0.273, change: 0.001, changePercent: 0.37, volume: 26774702, marketCap: 520000000, sector: "Energy", high52w: 0.306, low52w: 0.232, updatedAt: new Date().toISOString() },
  { symbol: "OQBI", name: "OQ Base Industries", nameAr: "أوكيو للصناعات الأساسية", price: 0.320, change: 0.000, changePercent: 0.00, volume: 14558505, marketCap: 380000000, sector: "Energy", high52w: 0.358, low52w: 0.272, updatedAt: new Date().toISOString() },
  { symbol: "OOMS", name: "Oman Oil Marketing", nameAr: "النفط العمانية للتسويق", price: 1.200, change: 0.000, changePercent: 0.00, volume: 456, marketCap: 362000000, sector: "Energy", high52w: 1.344, low52w: 1.020, updatedAt: new Date().toISOString() },
  { symbol: "ABRJ", name: "Abraj Energy Services", nameAr: "أبراج للخدمات النفطية", price: 0.493, change: -0.002, changePercent: -0.40, volume: 825087, marketCap: 210000000, sector: "Energy", high52w: 0.552, low52w: 0.419, updatedAt: new Date().toISOString() },
  { symbol: "MHAS", name: "Al Maha Petroleum Products", nameAr: "المها للبترول", price: 1.155, change: -0.003, changePercent: -0.26, volume: 390, marketCap: 568000000, sector: "Energy", high52w: 1.294, low52w: 0.982, updatedAt: new Date().toISOString() },
  { symbol: "PHPC", name: "Phoenix Power", nameAr: "العنقاء للطاقة", price: 0.224, change: -0.003, changePercent: -1.33, volume: 181418, marketCap: 180000000, sector: "Energy", high52w: 0.251, low52w: 0.190, updatedAt: new Date().toISOString() },
  { symbol: "MSPW", name: "Musandam Power", nameAr: "مسندم للطاقة", price: 0.350, change: 0.008, changePercent: 2.34, volume: 4567, marketCap: 95000000, sector: "Energy", high52w: 0.392, low52w: 0.297, updatedAt: new Date().toISOString() },
  { symbol: "SUWP", name: "Al Suwadi Power", nameAr: "السوادي للطاقة", price: 0.203, change: 0.005, changePercent: 2.51, volume: 1061820, marketCap: 85000000, sector: "Energy", high52w: 0.227, low52w: 0.173, updatedAt: new Date().toISOString() },
  { symbol: "BATP", name: "Albatinah Power", nameAr: "الباطنة للطاقة", price: 0.203, change: 0.004, changePercent: 2.01, volume: 1343234, marketCap: 78000000, sector: "Energy", high52w: 0.227, low52w: 0.173, updatedAt: new Date().toISOString() },
  { symbol: "BRDE", name: "Barka Desalination", nameAr: "بركاء لتحلية المياه", price: 0.174, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 65000000, sector: "Energy", high52w: 0.195, low52w: 0.148, updatedAt: new Date().toISOString() },
  { symbol: "BWPC", name: "Barka Water & Power", nameAr: "بركاء للمياه والطاقة", price: 0.171, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 58000000, sector: "Energy", high52w: 0.192, low52w: 0.145, updatedAt: new Date().toISOString() },
  { symbol: "SSPW", name: "Sembcorp Salalah Power", nameAr: "سيمبكورب صلالة", price: 0.263, change: 0.000, changePercent: 0.00, volume: 77128, marketCap: 72000000, sector: "Energy", high52w: 0.295, low52w: 0.224, updatedAt: new Date().toISOString() },
  { symbol: "SMNP", name: "SMN Power Holding", nameAr: "اس ام ان باور القابضة", price: 0.223, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 55000000, sector: "Energy", high52w: 0.250, low52w: 0.190, updatedAt: new Date().toISOString() },
  { symbol: "OMVS", name: "Ominvest", nameAr: "أومينفست", price: 0.393, change: -0.001, changePercent: -0.25, volume: 200, marketCap: 145000000, sector: "Investment", high52w: 0.440, low52w: 0.334, updatedAt: new Date().toISOString() },
  { symbol: "AAIC", name: "Alanwar Investment", nameAr: "الأنوار للإستثمارات", price: 0.186, change: 0.003, changePercent: 1.64, volume: 193999, marketCap: 84000000, sector: "Investment", high52w: 0.208, low52w: 0.158, updatedAt: new Date().toISOString() },
  { symbol: "GFIC", name: "Global Financial Investment", nameAr: "الدولية للاستثمارات المالية", price: 0.331, change: 0.001, changePercent: 0.30, volume: 163000, marketCap: 98000000, sector: "Investment", high52w: 0.371, low52w: 0.281, updatedAt: new Date().toISOString() },
  { symbol: "DIDI", name: "Dhofar Intl Development", nameAr: "ظفار الدولية للتنمية", price: 0.344, change: 0.000, changePercent: 0.00, volume: 112, marketCap: 62000000, sector: "Investment", high52w: 0.385, low52w: 0.292, updatedAt: new Date().toISOString() },
  { symbol: "OEIO", name: "Oman Emirates Investment", nameAr: "عمان والإمارات القابضة", price: 0.173, change: -0.001, changePercent: -0.57, volume: 81500, marketCap: 48000000, sector: "Investment", high52w: 0.194, low52w: 0.147, updatedAt: new Date().toISOString() },
  { symbol: "ONES", name: "Oman National Engineering", nameAr: "الوطنية العمانية للهندسة", price: 0.156, change: 0.002, changePercent: 1.30, volume: 33000, marketCap: 42000000, sector: "Investment", high52w: 0.175, low52w: 0.133, updatedAt: new Date().toISOString() },
  { symbol: "AOFS", name: "Al Omaniya Financial Services", nameAr: "العمانية لخدمات التمويل", price: 0.165, change: 0.000, changePercent: 0.00, volume: 49300, marketCap: 55000000, sector: "Financial", high52w: 0.185, low52w: 0.140, updatedAt: new Date().toISOString() },
  { symbol: "UFCI", name: "United Finance", nameAr: "المتحدة للتمويل", price: 0.090, change: 0.000, changePercent: 0.00, volume: 335800, marketCap: 38000000, sector: "Financial", high52w: 0.101, low52w: 0.076, updatedAt: new Date().toISOString() },
  { symbol: "OUIC", name: "Oman United Insurance", nameAr: "العمانية المتحدة للتأمين", price: 0.370, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 72000000, sector: "Financial", high52w: 0.414, low52w: 0.315, updatedAt: new Date().toISOString() },
  { symbol: "AMAT", name: "Madina Takaful", nameAr: "المدينة تكافل", price: 0.124, change: 0.000, changePercent: 0.00, volume: 62827, marketCap: 32000000, sector: "Financial", high52w: 0.139, low52w: 0.105, updatedAt: new Date().toISOString() },
  { symbol: "SIHC", name: "Al Sharqiya Investment", nameAr: "الشرقية للاستثمار القابضة", price: 0.115, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 28000000, sector: "Investment", high52w: 0.129, low52w: 0.098, updatedAt: new Date().toISOString() },
  { symbol: "ASCO", name: "Asyad Shipping", nameAr: "اسياد للنقل البحري", price: 0.306, change: -0.003, changePercent: -0.97, volume: 3830493, marketCap: 420000000, sector: "Services", high52w: 0.343, low52w: 0.260, updatedAt: new Date().toISOString() },
  { symbol: "RNSS", name: "Renaissance Services", nameAr: "النهضة للخدمات", price: 0.365, change: -0.003, changePercent: -0.82, volume: 90292, marketCap: 178000000, sector: "Services", high52w: 0.409, low52w: 0.310, updatedAt: new Date().toISOString() },
  { symbol: "AJSS", name: "Aljazeera Services", nameAr: "الجزيرة للخدمات", price: 0.295, change: 0.007, changePercent: 2.43, volume: 22800, marketCap: 48000000, sector: "Services", high52w: 0.330, low52w: 0.251, updatedAt: new Date().toISOString() },
  { symbol: "OCAI", name: "Oman Cables Industry", nameAr: "صناعة الكابلات العمانية", price: 2.880, change: -0.120, changePercent: -4.00, volume: 4000, marketCap: 185000000, sector: "Industrial", high52w: 3.226, low52w: 2.448, updatedAt: new Date().toISOString() },
  { symbol: "OCOI", name: "Oman Cement", nameAr: "الإسمنت العمانية", price: 0.550, change: 0.000, changePercent: 0.00, volume: 100, marketCap: 95000000, sector: "Industrial", high52w: 0.616, low52w: 0.468, updatedAt: new Date().toISOString() },
  { symbol: "ATMI", name: "Jazeera Steel Products", nameAr: "منتجات الفولاذ للجزيرة", price: 0.775, change: -0.025, changePercent: -3.13, volume: 55124, marketCap: 125000000, sector: "Industrial", high52w: 0.868, low52w: 0.659, updatedAt: new Date().toISOString() },
  { symbol: "GMPI", name: "Gulf Mushroom Products", nameAr: "منتجات الفطر الخليجية", price: 0.424, change: 0.002, changePercent: 0.47, volume: 13546, marketCap: 42000000, sector: "Industrial", high52w: 0.475, low52w: 0.360, updatedAt: new Date().toISOString() },
  { symbol: "SPFI", name: "Asaffa Foods", nameAr: "الصافية للأغذية", price: 0.790, change: -0.031, changePercent: -3.78, volume: 4454, marketCap: 58000000, sector: "Industrial", high52w: 0.885, low52w: 0.672, updatedAt: new Date().toISOString() },
  { symbol: "VOES", name: "Voltamp Energy", nameAr: "فولتامب للطاقة", price: 1.850, change: 0.000, changePercent: 0.00, volume: 16498, marketCap: 95000000, sector: "Industrial", high52w: 2.072, low52w: 1.572, updatedAt: new Date().toISOString() },
  { symbol: "AJSP", name: "Jazerah Services Preferred", nameAr: "الجزيرة للخدمات-أسهم ممتازة", price: 0.786, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 0, sector: "Services", high52w: 0.880, low52w: 0.668, updatedAt: new Date().toISOString() },
  { symbol: "OOMP", name: "Oman Oil Marketing Preferred", nameAr: "النفط العمانية - أسهم ممتازة", price: 0.250, change: 0.000, changePercent: 0.00, volume: 0, marketCap: 0, sector: "Energy", high52w: 0.280, low52w: 0.212, updatedAt: new Date().toISOString() },
];

const MSX_SYMBOLS = new Set(MSX_REFERENCE_DATA.map((s) => s.symbol));

let liveStockCache: StockData[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface MsxApiStock {
  Symbol: string;
  LTP: string;
  ClosePrice: string;
  PrevClose: string;
  OpenPrice: string;
  High: string;
  Low: string;
  ChangeVal: string;
  Change: string;
  Volume: string;
  Turnover: string;
  ShortNameEn: string;
  ShortNameAr: string;
}

/**
 * Fetch live/delayed market data from the MSX internal JSON API.
 * The endpoint is the same one the market-watch-custom.aspx page uses.
 * Returns a map of symbol → live quote data, or null on failure.
 */
async function fetchLiveMsxData(): Promise<Map<string, {
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
}> | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
      "Content-Type": "application/json; charset=utf-8",
      "X-Requested-With": "XMLHttpRequest",
      "Accept": "application/json, text/javascript, */*; q=0.01",
      "Referer": "https://www.msx.om/market-watch-custom.aspx",
      "Origin": "https://www.msx.om",
    };

    let sessionCookie = "";
    try {
      const sessionRes = await fetch("https://www.msx.om/market-watch-custom.aspx", {
        signal: controller.signal,
        headers: { "User-Agent": headers["User-Agent"] },
      });
      const setCookie = sessionRes.headers.get("set-cookie") ?? "";
      const cookieMatch = setCookie.match(/incap_ses_[^=]+=([^;]+)/);
      if (cookieMatch) {
        sessionCookie = `incap_ses_${cookieMatch[0].split("=")[0].replace("incap_ses_", "")}=${cookieMatch[1]}`;
      }
    } catch {
      // Session cookie optional — proceed without it
    }

    const res = await fetch("https://www.msx.om/APIPage.aspx/GetPageData", {
      method: "POST",
      signal: controller.signal,
      headers: {
        ...headers,
        ...(sessionCookie ? { Cookie: sessionCookie } : {}),
      },
      body: JSON.stringify({ sHiddens: "1|0|false||0|||0" }),
    });
    clearTimeout(timeout);

    if (!res.ok) {
      logger.warn({ status: res.status }, "MSX API returned non-OK status");
      return null;
    }

    const raw = await res.text();
    const outer = JSON.parse(raw) as { d: string };
    const dStr = outer.d;

    const jsonEnd = dStr.lastIndexOf("}]}]}");
    if (jsonEnd < 0) {
      logger.warn("MSX API response has unexpected format");
      return null;
    }

    const inner = JSON.parse(dStr.slice(0, jsonEnd + 5)) as {
      Status: string;
      Data: Array<{ MarketList: MsxApiStock[] }>;
    };

    if (inner.Status !== "Success") {
      logger.warn({ status: inner.Status }, "MSX API returned non-success status");
      return null;
    }

    const allStocks: MsxApiStock[] = inner.Data.flatMap((g) => g.MarketList ?? []);
    const updates = new Map<string, {
      price: number; change: number; changePercent: number;
      volume: number; open: number; high: number; low: number; prevClose: number;
    }>();

    for (const s of allStocks) {
      if (!MSX_SYMBOLS.has(s.Symbol)) continue;

      const ltp = parseFloat(s.LTP) || parseFloat(s.ClosePrice) || parseFloat(s.PrevClose);
      if (!ltp || ltp <= 0) continue;

      const changeVal = parseFloat(s.ChangeVal) || 0;
      const changePct = parseFloat(s.Change) || 0;
      const volume = parseInt(s.Volume, 10) || 0;
      const open = parseFloat(s.OpenPrice) || ltp;
      const high = parseFloat(s.High) || ltp;
      const low = parseFloat(s.Low) || ltp;
      const prevClose = parseFloat(s.PrevClose) || ltp;

      updates.set(s.Symbol, { price: ltp, change: changeVal, changePercent: changePct, volume, open, high, low, prevClose });
    }

    logger.info({ count: updates.size }, "MSX live fetch succeeded");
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
      return {
        ...s,
        price: live.price,
        change: live.change,
        changePercent: live.changePercent,
        volume: live.volume,
        updatedAt,
        isSimulated: false,
      };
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
