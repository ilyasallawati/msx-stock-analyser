import { Ionicons } from "@expo/vector-icons";
import {
  useGetStocks,
  useGetStockDetail,
  useGetStockIndicators,
  Stock,
  StockDetail,
  Ohlcv,
  TechnicalIndicators,
  TechnicalIndicatorsCurrentSignals,
  TechnicalIndicatorsBollingerBandsItem,
  TechnicalIndicatorsVolumeBarsItem,
  GetStockDetailPeriod,
} from "@workspace/api-client-react";
import React, { useCallback, useState } from "react";
import {
  FlatList,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

type Period = "1m" | "3m" | "6m" | "1y";
const PERIODS: Period[] = ["1m", "3m", "6m", "1y"];

const MAIN_H = 200;
const SUB_H = 70;
const VOL_H = 50;
const PAD_L = 4;
const PAD_R = 40;
const PAD_T = 8;
const PAD_B = 4;

interface CrosshairState {
  idx: number;
  date: string;
  close: number;
  rsi: number | null;
  macd: number | null;
}

function buildPath(
  values: number[],
  chartW: number,
  chartH: number,
  min: number,
  max: number
): string {
  const range = max - min || 0.001;
  const innerW = chartW - PAD_L - PAD_R;
  const innerH = chartH - PAD_T - PAD_B;
  return values
    .map((v, i) => {
      const x = PAD_L + (values.length > 1 ? (i / (values.length - 1)) * innerW : innerW / 2);
      const y = PAD_T + ((max - v) / range) * innerH;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildAreaPath(
  values: number[],
  chartW: number,
  chartH: number,
  min: number,
  max: number
): string {
  const line = buildPath(values, chartW, chartH, min, max);
  const innerW = chartW - PAD_L - PAD_R;
  const lastX = PAD_L + innerW;
  const baseY = chartH - PAD_B;
  return `${line} L ${lastX.toFixed(1)} ${baseY} L ${PAD_L} ${baseY} Z`;
}

function OverlaidChart({
  candles,
  sma20,
  ema20,
  sma50,
  ema50,
  sma200,
  ema200,
  bollingerBands,
  theme,
  chartColor,
  onCrosshair,
}: {
  candles: Ohlcv[];
  sma20: number[];
  ema20: number[];
  sma50: number[];
  ema50: number[];
  sma200: number[];
  ema200: number[];
  bollingerBands: TechnicalIndicatorsBollingerBandsItem[];
  theme: typeof Colors.dark;
  chartColor: string;
  onCrosshair: (idx: number | null) => void;
}) {
  const [chartW, setChartW] = useState(320);
  const crosshairX = useSharedValue(-1);
  const crosshairActive = useSharedValue(false);

  const Svg = require("react-native-svg").Svg;
  const Path = require("react-native-svg").Path;
  const Defs = require("react-native-svg").Defs;
  const LinearGradient = require("react-native-svg").LinearGradient;
  const Stop = require("react-native-svg").Stop;
  const Line = require("react-native-svg").Line;
  const Text2 = require("react-native-svg").Text;

  const closes = candles.map((c) => c.close);
  const innerW = chartW - PAD_L - PAD_R;

  const updateCrosshair = useCallback(
    (x: number) => {
      const clamped = Math.max(PAD_L, Math.min(chartW - PAD_R, x));
      const idx = Math.round(((clamped - PAD_L) / innerW) * (closes.length - 1));
      onCrosshair(Math.max(0, Math.min(closes.length - 1, idx)));
    },
    [closes.length, chartW, innerW, onCrosshair]
  );

  const crosshairStyle = useAnimatedStyle(() => ({
    position: "absolute",
    left: crosshairX.value,
    top: PAD_T,
    bottom: PAD_B,
    width: 1,
    backgroundColor: theme.textSecondary,
    opacity: crosshairActive.value ? 0.4 : 0,
  }));

  if (!closes.length) return null;

  const allValues = [
    ...closes,
    ...sma20, ...ema20, ...sma50, ...ema50, ...sma200, ...ema200,
    ...bollingerBands.map((b) => b.upper),
    ...bollingerBands.map((b) => b.lower),
  ].filter((v) => v > 0);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);

  const toX = (i: number, total: number) =>
    PAD_L + (total > 1 ? (i / (total - 1)) * innerW : innerW / 2);
  const toY = (v: number) => {
    const range = maxVal - minVal || 0.001;
    return PAD_T + ((maxVal - v) / range) * (MAIN_H - PAD_T - PAD_B);
  };

  const closePath = buildPath(closes, chartW, MAIN_H, minVal, maxVal);
  const areaPath = buildAreaPath(closes, chartW, MAIN_H, minVal, maxVal);

  const sma20Path = sma20.length > 1 ? buildPath(sma20, chartW, MAIN_H, minVal, maxVal) : null;
  const ema20Path = ema20.length > 1 ? buildPath(ema20, chartW, MAIN_H, minVal, maxVal) : null;
  const sma50Path = sma50.length > 1 ? buildPath(sma50, chartW, MAIN_H, minVal, maxVal) : null;
  const ema50Path = ema50.length > 1 ? buildPath(ema50, chartW, MAIN_H, minVal, maxVal) : null;
  const sma200Path = sma200.length > 1 ? buildPath(sma200, chartW, MAIN_H, minVal, maxVal) : null;
  const ema200Path = ema200.length > 1 ? buildPath(ema200, chartW, MAIN_H, minVal, maxVal) : null;

  const bbUpperPath = bollingerBands.length > 1
    ? buildPath(bollingerBands.map((b) => b.upper), chartW, MAIN_H, minVal, maxVal)
    : null;
  const bbLowerPath = bollingerBands.length > 1
    ? buildPath(bollingerBands.map((b) => b.lower), chartW, MAIN_H, minVal, maxVal)
    : null;
  const bbBandPath = bbUpperPath && bollingerBands.length > 1
    ? (() => {
        const lowerValues = bollingerBands.map((b) => b.lower);
        const n = lowerValues.length;
        const range = maxVal - minVal || 0.001;
        const innerW = chartW - PAD_L - PAD_R;
        const innerH = MAIN_H - PAD_T - PAD_B;
        const reverseSegments = [...lowerValues]
          .map((v, i) => {
            const ri = n - 1 - i;
            const x = PAD_L + (n > 1 ? (ri / (n - 1)) * innerW : innerW / 2);
            const y = PAD_T + ((maxVal - lowerValues[ri]) / range) * innerH;
            return `L ${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(" ");
        return `${bbUpperPath} ${reverseSegments} Z`;
      })()
    : null;

  const priceLabels = 3;
  const priceSteps = Array.from({ length: priceLabels }, (_, i) =>
    minVal + (i / (priceLabels - 1)) * (maxVal - minVal)
  );

  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      crosshairActive.value = true;
      crosshairX.value = Math.max(PAD_L, Math.min(chartW - PAD_R, e.x));
      runOnJS(updateCrosshair)(e.x);
    })
    .onUpdate((e) => {
      crosshairX.value = Math.max(PAD_L, Math.min(chartW - PAD_R, e.x));
      runOnJS(updateCrosshair)(e.x);
    })
    .onEnd(() => {
      crosshairActive.value = false;
      runOnJS(onCrosshair)(null);
    });

  return (
    <GestureDetector gesture={panGesture}>
      <View
        style={{ height: MAIN_H, width: "100%" }}
        onLayout={(e: LayoutChangeEvent) => setChartW(e.nativeEvent.layout.width)}
      >
        <Svg width="100%" height={MAIN_H} viewBox={`0 0 ${chartW} ${MAIN_H}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={chartColor} stopOpacity="0.18" />
              <Stop offset="100%" stopColor={chartColor} stopOpacity="0.01" />
            </LinearGradient>
          </Defs>

          {priceSteps.map((price, i) => {
            const y = toY(price);
            return (
              <React.Fragment key={i}>
                <Line
                  x1={PAD_L}
                  y1={y}
                  x2={chartW - PAD_R}
                  y2={y}
                  stroke={theme.border}
                  strokeWidth={0.5}
                  strokeDasharray="3,4"
                />
                <Text2
                  x={chartW - PAD_R + 3}
                  y={y + 4}
                  fontSize={8}
                  fill={theme.textSecondary}
                  textAnchor="start"
                >
                  {price.toFixed(3)}
                </Text2>
              </React.Fragment>
            );
          })}

          {bbBandPath && (
            <Path d={bbBandPath} fill="rgba(168,85,247,0.06)" stroke="none" />
          )}
          {bbUpperPath && (
            <Path d={bbUpperPath} stroke="#A855F7" strokeWidth={0.8} fill="none" strokeDasharray="3,3" />
          )}
          {bbLowerPath && (
            <Path d={bbLowerPath} stroke="#A855F7" strokeWidth={0.8} fill="none" strokeDasharray="3,3" />
          )}

          {sma200Path && (
            <Path d={sma200Path} stroke="#60A5FA" strokeWidth={1} fill="none" />
          )}
          {ema200Path && (
            <Path d={ema200Path} stroke="#818CF8" strokeWidth={1} fill="none" strokeDasharray="4,2" />
          )}
          {sma50Path && (
            <Path d={sma50Path} stroke="#FB923C" strokeWidth={1} fill="none" />
          )}
          {ema50Path && (
            <Path d={ema50Path} stroke="#34D399" strokeWidth={1} fill="none" />
          )}
          {sma20Path && (
            <Path d={sma20Path} stroke="#F59E0B" strokeWidth={1} fill="none" />
          )}
          {ema20Path && (
            <Path d={ema20Path} stroke="#FCD34D" strokeWidth={0.8} fill="none" strokeDasharray="3,2" />
          )}

          <Path d={areaPath} fill="url(#areaGrad2)" />
          <Path d={closePath} stroke={chartColor} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <Animated.View style={crosshairStyle} />
      </View>
    </GestureDetector>
  );
}

function SubChart({
  values,
  min,
  max,
  color,
  label,
  lastValue,
  refLines,
  theme,
}: {
  values: number[];
  min: number;
  max: number;
  color: string;
  label: string;
  lastValue: string;
  refLines?: { y: number; color: string }[];
  theme: typeof Colors.dark;
}) {
  const [chartW, setChartW] = useState(320);

  const Svg = require("react-native-svg").Svg;
  const Path = require("react-native-svg").Path;
  const Line = require("react-native-svg").Line;

  if (!values.length) return null;

  const path = buildPath(values, chartW, SUB_H, min, max);

  const toY = (v: number) => {
    const range = max - min || 0.001;
    return PAD_T + ((max - v) / range) * (SUB_H - PAD_T - PAD_B);
  };

  return (
    <View style={[styles.subChartContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.subChartHeader}>
        <Text style={[styles.subChartLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.subChartValue, { color }]}>{lastValue}</Text>
      </View>
      <View
        style={{ height: SUB_H, width: "100%" }}
        onLayout={(e: LayoutChangeEvent) => setChartW(e.nativeEvent.layout.width)}
      >
        <Svg width="100%" height={SUB_H} viewBox={`0 0 ${chartW} ${SUB_H}`} preserveAspectRatio="none">
          {(refLines ?? []).map((r, i) => (
            <Line
              key={i}
              x1={PAD_L}
              y1={toY(r.y)}
              x2={chartW - PAD_R}
              y2={toY(r.y)}
              stroke={r.color}
              strokeWidth={0.7}
              strokeDasharray="4,3"
            />
          ))}
          <Path d={path} stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" />
        </Svg>
      </View>
    </View>
  );
}

function VolumeSubChart({
  bars,
  theme,
}: {
  bars: TechnicalIndicatorsVolumeBarsItem[];
  theme: typeof Colors.dark;
}) {
  const [chartW, setChartW] = useState(320);

  const Svg = require("react-native-svg").Svg;
  const Rect = require("react-native-svg").Rect;

  if (!bars.length) return null;
  const maxVol = Math.max(...bars.map((b) => b.volume));
  const barW = Math.max(1, (chartW - PAD_L - PAD_R) / bars.length - 0.5);

  return (
    <View style={[styles.subChartContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.subChartHeader}>
        <Text style={[styles.subChartLabel, { color: theme.textSecondary }]}>Volume</Text>
        <Text style={[styles.subChartValue, { color: theme.textSecondary }]}>
          {((bars[bars.length - 1]?.volume ?? 0) / 1000).toFixed(0)}K
        </Text>
      </View>
      <View
        style={{ height: VOL_H, width: "100%" }}
        onLayout={(e: LayoutChangeEvent) => setChartW(e.nativeEvent.layout.width)}
      >
        <Svg width="100%" height={VOL_H} viewBox={`0 0 ${chartW} ${VOL_H}`} preserveAspectRatio="none">
          {bars.map((bar, i) => {
            const barH = Math.max(2, (bar.volume / maxVol) * (VOL_H - PAD_T - PAD_B));
            const x = PAD_L + i * ((chartW - PAD_L - PAD_R) / bars.length);
            return (
              <Rect
                key={bar.date}
                x={x}
                y={VOL_H - PAD_B - barH}
                width={barW}
                height={barH}
                fill={bar.direction === "up" ? theme.tint : theme.negative}
                opacity={0.75}
              />
            );
          })}
        </Svg>
      </View>
    </View>
  );
}

function LegendDot({ color, label, value }: { color: string; label: string; value?: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
      {value ? <Text style={[styles.legendValue, { color }]}>{value}</Text> : null}
    </View>
  );
}

function SignalBadge({ label, value, theme }: { label: string; value: string; theme: typeof Colors.dark }) {
  const isPositive = ["bullish", "uptrend", "oversold"].includes(value);
  const isNegative = ["bearish", "downtrend", "overbought"].includes(value);
  const color = isPositive ? theme.tint : isNegative ? theme.negative : theme.warning;
  const bg = isPositive ? "rgba(0,200,150,0.1)" : isNegative ? "rgba(255,69,96,0.1)" : "rgba(255,165,0,0.1)";

  return (
    <View style={[styles.signalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.signalLabel, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{label}</Text>
      <View style={[styles.signalBadge, { backgroundColor: bg }]}>
        <Text style={[styles.signalValue, { color, fontFamily: "Inter_700Bold" }]}>
          {value.toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

function RSIGauge({ value, theme }: { value: number; theme: typeof Colors.dark }) {
  const pct = value / 100;
  const color = value > 70 ? theme.negative : value < 30 ? theme.tint : theme.warning;

  return (
    <View style={[styles.gaugeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.gaugeHeader}>
        <Text style={[styles.gaugeName, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>RSI (14)</Text>
        <Text style={[styles.gaugeValue, { color, fontFamily: "Inter_700Bold" }]}>{value.toFixed(1)}</Text>
      </View>
      <View style={[styles.gaugeTrack, { backgroundColor: theme.backgroundTertiary }]}>
        <View style={styles.gaugeZones}>
          <View style={{ flex: 30, backgroundColor: "rgba(0,200,150,0.3)", borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
          <View style={{ flex: 40, backgroundColor: "rgba(255,165,0,0.15)" }} />
          <View style={{ flex: 30, backgroundColor: "rgba(255,69,96,0.3)", borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
        </View>
        <View style={styles.gaugeIndicatorTrack}>
          <View style={[styles.gaugeIndicatorFill, { flex: Math.max(1, Math.min(98, pct * 100)) }]} />
          <View style={[styles.gaugeMarker, { backgroundColor: color }]} />
          <View style={{ flex: Math.max(1, 98 - Math.max(1, Math.min(98, pct * 100))) }} />
        </View>
      </View>
      <View style={styles.gaugeLabels}>
        <Text style={[styles.gaugeLabelText, { color: theme.tint, fontFamily: "Inter_400Regular" }]}>Oversold 30</Text>
        <Text style={[styles.gaugeLabelText, { color: theme.negative, fontFamily: "Inter_400Regular" }]}>Overbought 70</Text>
      </View>
    </View>
  );
}

export default function AnalysisScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const [selectedSymbol, setSelectedSymbol] = useState<string>("BKMB");
  const [period, setPeriod] = useState<Period>("3m");
  const [showPicker, setShowPicker] = useState(false);
  const [crosshairInfo, setCrosshairInfo] = useState<CrosshairState | null>(null);

  const { data: stocks } = useGetStocks({});
  const { data: stockDetail } = useGetStockDetail(selectedSymbol, { period: period as GetStockDetailPeriod }) as { data: StockDetail | undefined };
  const { data: indicators, isLoading } = useGetStockIndicators(selectedSymbol, { period }) as { data: TechnicalIndicators | undefined; isLoading: boolean };

  const selectedStock: Stock | undefined = stocks?.find((s) => s.symbol === selectedSymbol);
  const candles: Ohlcv[] = (stockDetail?.history ?? []).slice(-90);

  const sma20 = (indicators?.sma20 ?? []).map((s) => s.value);
  const ema20 = (indicators?.ema20 ?? []).map((s) => s.value);
  const sma50 = (indicators?.sma50 ?? []).map((s) => s.value);
  const ema50 = (indicators?.ema50 ?? []).map((s) => s.value);
  const sma200 = (indicators?.sma200 ?? []).map((s) => s.value);
  const ema200 = (indicators?.ema200 ?? []).map((s) => s.value);
  const bollingerBands: TechnicalIndicatorsBollingerBandsItem[] = indicators?.bollingerBands ?? [];
  const rsiValues = (indicators?.rsi ?? []).map((r) => r.value);
  const macdValues = (indicators?.macd ?? []).map((m) => m.macd);
  const volumeBars: TechnicalIndicatorsVolumeBarsItem[] = indicators?.volumeBars ?? [];
  const signals: TechnicalIndicatorsCurrentSignals | undefined = indicators?.currentSignals;

  const isPositive = (selectedStock?.changePercent ?? 0) >= 0;
  const chartColor = isPositive ? theme.tint : theme.negative;

  const rsiMin = 0;
  const rsiMax = 100;
  const macdAll = macdValues;
  const macdMin = macdAll.length ? Math.min(...macdAll) : -0.01;
  const macdMax = macdAll.length ? Math.max(...macdAll) : 0.01;

  const lastSma20 = sma20[sma20.length - 1];
  const lastEma20 = ema20[ema20.length - 1];
  const lastSma50 = sma50[sma50.length - 1];
  const lastEma50 = ema50[ema50.length - 1];
  const lastSma200 = sma200[sma200.length - 1];
  const lastEma200 = ema200[ema200.length - 1];
  const lastBB = bollingerBands[bollingerBands.length - 1];

  const onCrosshair = useCallback(
    (idx: number | null) => {
      if (idx === null) {
        setCrosshairInfo(null);
        return;
      }
      const c = candles[idx];
      const rsi = rsiValues[idx] ?? null;
      const macd = macdValues[idx] ?? null;
      if (c) {
        setCrosshairInfo({ idx, date: c.date, close: c.close, rsi, macd });
      }
    },
    [candles, rsiValues, macdValues]
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.header, { paddingTop: topInset + 12 }]}>
          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>Analysis</Text>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => setShowPicker(!showPicker)}
              style={[styles.stockPicker, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <Text style={[styles.stockPickerText, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{selectedSymbol}</Text>
              <Text style={[styles.stockPickerName, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>
                {selectedStock?.name ?? ""}
              </Text>
              <Ionicons name={showPicker ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
            </Pressable>

            <View style={[styles.periodRow, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
              {PERIODS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[styles.periodBtn, period === p && { backgroundColor: theme.tint }]}
                >
                  <Text style={[styles.periodText, { color: period === p ? "#fff" : theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
                    {p.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {showPicker && (
          <View style={[styles.pickerDropdown, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <FlatList
              data={(stocks ?? []) as Stock[]}
              keyExtractor={(s) => s.symbol}
              style={{ maxHeight: 200 }}
              renderItem={({ item }: { item: Stock }) => (
                <Pressable
                  onPress={() => {
                    setSelectedSymbol(item.symbol);
                    setShowPicker(false);
                  }}
                  style={[styles.pickerItem, { borderBottomColor: theme.border }]}
                >
                  <Text style={[styles.pickerSymbol, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{item.symbol}</Text>
                  <Text style={[styles.pickerName, { color: theme.text, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>{item.name}</Text>
                </Pressable>
              )}
            />
          </View>
        )}

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 }]}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <View style={styles.loadingCenter}>
              <Ionicons name="hourglass-outline" size={28} color={theme.textSecondary} />
              <Text style={[styles.loadingText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>Calculating indicators...</Text>
            </View>
          ) : (
            <>
              {crosshairInfo && (
                <View style={[styles.crosshairTooltip, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Text style={[styles.crosshairDate, { color: theme.textSecondary }]}>{crosshairInfo.date}</Text>
                  <View style={styles.crosshairRow}>
                    <Text style={[styles.crosshairClose, { color: chartColor }]}>
                      {crosshairInfo.close.toFixed(3)} OMR
                    </Text>
                    {crosshairInfo.rsi !== null && (
                      <Text style={[styles.crosshairStat, { color: theme.warning }]}>
                        RSI {crosshairInfo.rsi.toFixed(1)}
                      </Text>
                    )}
                    {crosshairInfo.macd !== null && (
                      <Text style={[styles.crosshairStat, { color: theme.tint }]}>
                        MACD {crosshairInfo.macd.toFixed(4)}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              <View style={[styles.mainChartWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.mainChartHeader}>
                  <Text style={[styles.mainChartTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
                    {selectedSymbol} · Price & Indicators
                  </Text>
                  <Text style={[styles.mainChartHint, { color: theme.textSecondary }]}>drag to inspect</Text>
                </View>

                <OverlaidChart
                  candles={candles}
                  sma20={sma20}
                  ema20={ema20}
                  sma50={sma50}
                  ema50={ema50}
                  sma200={sma200}
                  ema200={ema200}
                  bollingerBands={bollingerBands}
                  theme={theme}
                  chartColor={chartColor}
                  onCrosshair={onCrosshair}
                />

                <View style={styles.legendRow}>
                  <LegendDot color={chartColor} label="Price" value={selectedStock?.price.toFixed(3)} />
                  {lastSma20 !== undefined && (
                    <LegendDot color="#F59E0B" label="SMA20" value={lastSma20.toFixed(3)} />
                  )}
                  {lastEma20 !== undefined && (
                    <LegendDot color="#FCD34D" label="EMA20" value={lastEma20.toFixed(3)} />
                  )}
                  {lastSma50 !== undefined && (
                    <LegendDot color="#FB923C" label="SMA50" value={lastSma50.toFixed(3)} />
                  )}
                  {lastEma50 !== undefined && (
                    <LegendDot color="#34D399" label="EMA50" value={lastEma50.toFixed(3)} />
                  )}
                  {lastSma200 !== undefined && (
                    <LegendDot color="#60A5FA" label="SMA200" value={lastSma200.toFixed(3)} />
                  )}
                  {lastEma200 !== undefined && (
                    <LegendDot color="#818CF8" label="EMA200" value={lastEma200.toFixed(3)} />
                  )}
                  {lastBB && (
                    <LegendDot color="#A855F7" label="BB" value={`${lastBB.lower.toFixed(3)}–${lastBB.upper.toFixed(3)}`} />
                  )}
                </View>
              </View>

              {rsiValues.length > 0 && (
                <SubChart
                  values={rsiValues.slice(-90)}
                  min={rsiMin}
                  max={rsiMax}
                  color={theme.warning}
                  label="RSI (14)"
                  lastValue={(rsiValues[rsiValues.length - 1] ?? 0).toFixed(1)}
                  refLines={[
                    { y: 70, color: theme.negative },
                    { y: 50, color: theme.border },
                    { y: 30, color: theme.tint },
                  ]}
                  theme={theme}
                />
              )}

              {macdValues.length > 0 && (
                <SubChart
                  values={macdValues.slice(-90)}
                  min={macdMin}
                  max={macdMax}
                  color={theme.tint}
                  label="MACD"
                  lastValue={(macdValues[macdValues.length - 1] ?? 0).toFixed(4)}
                  refLines={[{ y: 0, color: theme.border }]}
                  theme={theme}
                />
              )}

              {volumeBars.length > 0 && (
                <VolumeSubChart bars={volumeBars.slice(-90)} theme={theme} />
              )}

              {signals && (
                <View style={styles.signalsSection}>
                  <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
                    CURRENT SIGNALS
                  </Text>
                  <View style={styles.signalsGrid}>
                    <SignalBadge label="MACD" value={signals.macdSignal} theme={theme} />
                    <SignalBadge label="Trend" value={signals.trendSignal} theme={theme} />
                    <SignalBadge label="BB" value={signals.bbSignal} theme={theme} />
                  </View>
                </View>
              )}

              {signals && (
                <View style={styles.signalsSection}>
                  <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
                    MOMENTUM
                  </Text>
                  <RSIGauge value={signals.rsi} theme={theme} />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 28, marginBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stockPicker: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 6, flex: 1 },
  stockPickerText: { fontSize: 14 },
  stockPickerName: { fontSize: 12, flex: 1 },
  periodRow: { flexDirection: "row", borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  periodText: { fontSize: 11 },
  pickerDropdown: { marginHorizontal: 16, borderRadius: 12, borderWidth: 1, marginBottom: 8, zIndex: 100 },
  pickerItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, gap: 10, borderBottomWidth: 1 },
  pickerSymbol: { fontSize: 13, width: 50 },
  pickerName: { flex: 1, fontSize: 13 },
  scroll: { paddingHorizontal: 16 },
  crosshairTooltip: { borderRadius: 10, borderWidth: 1, padding: 10, marginBottom: 8 },
  crosshairDate: { fontSize: 10, marginBottom: 4 },
  crosshairRow: { flexDirection: "row", gap: 12, alignItems: "center", flexWrap: "wrap" },
  crosshairClose: { fontSize: 16, fontFamily: "Inter_700Bold" },
  crosshairStat: { fontSize: 12, fontFamily: "Inter_500Medium" },
  mainChartWrapper: { borderRadius: 14, borderWidth: 1, overflow: "hidden", marginBottom: 10, padding: 12 },
  mainChartHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  mainChartTitle: { fontSize: 13 },
  mainChartHint: { fontSize: 9, opacity: 0.5 },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(128,128,128,0.2)" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 3.5 },
  legendLabel: { fontSize: 9, color: "rgba(128,128,128,0.8)", fontFamily: "Inter_400Regular" },
  legendValue: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  subChartContainer: { borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 10 },
  subChartHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  subChartLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  subChartValue: { fontSize: 12, fontFamily: "Inter_700Bold" },
  signalsSection: { marginTop: 10, marginBottom: 16 },
  sectionTitle: { fontSize: 11, letterSpacing: 1, marginBottom: 10 },
  signalsGrid: { flexDirection: "row", gap: 10 },
  signalCard: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12, alignItems: "center", gap: 6 },
  signalLabel: { fontSize: 11 },
  signalBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  signalValue: { fontSize: 12 },
  gaugeCard: { borderRadius: 14, borderWidth: 1, padding: 14 },
  gaugeHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  gaugeName: { fontSize: 14 },
  gaugeValue: { fontSize: 22 },
  gaugeTrack: { height: 12, borderRadius: 6, overflow: "hidden", position: "relative" },
  gaugeZones: { flexDirection: "row", position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  gaugeIndicatorTrack: { flexDirection: "row", position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center" },
  gaugeIndicatorFill: { height: "100%" },
  gaugeMarker: { width: 3, height: 16, borderRadius: 2 },
  gaugeLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  gaugeLabelText: { fontSize: 10 },
  loadingCenter: { paddingTop: 60, alignItems: "center", gap: 12 },
  loadingText: { fontSize: 14 },
});
