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
}

export interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const MSX_STOCKS: StockData[] = [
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

function addNoise(base: number, percent: number): number {
  const factor = 1 + (Math.random() - 0.5) * 2 * percent;
  return Math.round(base * factor * 1000) / 1000;
}

function generateOHLCV(basePrice: number, days: number): OHLCV[] {
  const history: OHLCV[] = [];
  let price = basePrice * (0.85 + Math.random() * 0.3);
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    if (date.getDay() === 5 || date.getDay() === 6) continue; // Skip Friday/Saturday (Oman weekend)

    const open = price;
    const volatility = 0.02;
    const trend = Math.random() > 0.48 ? 0.002 : -0.002;
    const high = open * (1 + Math.random() * volatility + Math.max(0, trend));
    const low = open * (1 - Math.random() * volatility + Math.min(0, trend));
    const close = low + Math.random() * (high - low);
    const volume = Math.floor(50000 + Math.random() * 500000);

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

export function getAllStocks(): StockData[] {
  return MSX_STOCKS.map((s) => ({
    ...s,
    price: addNoise(s.price, 0.005),
    change: addNoise(s.change, 0.1),
    changePercent: addNoise(s.changePercent, 0.1),
    updatedAt: new Date().toISOString(),
  }));
}

export function getStock(symbol: string): StockData | undefined {
  const stock = MSX_STOCKS.find((s) => s.symbol === symbol.toUpperCase());
  if (!stock) return undefined;
  return {
    ...stock,
    price: addNoise(stock.price, 0.005),
    change: addNoise(stock.change, 0.1),
    changePercent: addNoise(stock.changePercent, 0.1),
    updatedAt: new Date().toISOString(),
  };
}

export function getStockHistory(symbol: string, period: string): OHLCV[] {
  const stock = MSX_STOCKS.find((s) => s.symbol === symbol.toUpperCase());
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
  return generateOHLCV(stock.price, days);
}
