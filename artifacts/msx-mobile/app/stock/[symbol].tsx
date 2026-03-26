import { Ionicons } from "@expo/vector-icons";
import {
  useAddToWatchlist,
  useGetStockDetail,
  useGetStockIndicators,
  useGetWatchlist,
  useRemoveFromWatchlist,
  Stock,
  Ohlcv,
  StockDetail,
  TechnicalIndicators,
  TechnicalIndicatorsCurrentSignals,
  TechnicalIndicatorsBollingerBandsItem,
  GetStockDetailPeriod,
} from "@workspace/api-client-react";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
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
const PERIODS: { label: string; value: Period }[] = [
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "6M", value: "6m" },
  { label: "1Y", value: "1y" },
];

const CHART_H = 180;
const PAD_L = 8;
const PAD_R = 8;
const PAD_T = 12;
const PAD_B = 8;

function InteractiveOHLCVChart({
  candles,
  color,
  theme,
}: {
  candles: Ohlcv[];
  color: string;
  theme: typeof Colors.dark;
}) {
  const [chartW, setChartW] = useState(320);
  const crosshairX = useSharedValue(-1);
  const crosshairVisible = useSharedValue(false);
  const [crosshairInfo, setCrosshairInfo] = useState<{
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    idx: number;
  } | null>(null);

  const values = candles.map((c) => c.close);
  if (!values.length) return null;

  const minClose = Math.min(...values);
  const maxClose = Math.max(...values);
  const range = maxClose - minClose || 0.001;

  const innerW = chartW - PAD_L - PAD_R;
  const innerH = CHART_H - PAD_T - PAD_B;

  const toX = (i: number) =>
    PAD_L + (candles.length > 1 ? (i / (candles.length - 1)) * innerW : innerW / 2);
  const toY = (v: number) =>
    PAD_T + ((maxClose - v) / range) * innerH;

  const linePath = values
    .map((v, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${toX(values.length - 1).toFixed(1)} ${CHART_H} L ${toX(0).toFixed(1)} ${CHART_H} Z`;

  const updateCrosshair = useCallback(
    (x: number) => {
      const clamped = Math.max(PAD_L, Math.min(chartW - PAD_R, x));
      const idx = Math.round(((clamped - PAD_L) / innerW) * (candles.length - 1));
      const safeIdx = Math.max(0, Math.min(candles.length - 1, idx));
      const c = candles[safeIdx];
      if (c) {
        setCrosshairInfo({
          date: c.date,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
          idx: safeIdx,
        });
      }
    },
    [candles, chartW, innerW]
  );

  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      crosshairVisible.value = true;
      crosshairX.value = e.x;
      runOnJS(updateCrosshair)(e.x);
    })
    .onUpdate((e) => {
      crosshairX.value = Math.max(PAD_L, Math.min(chartW - PAD_R, e.x));
      runOnJS(updateCrosshair)(e.x);
    })
    .onEnd(() => {
      crosshairVisible.value = false;
      runOnJS(setCrosshairInfo)(null);
    });

  const tapGesture = Gesture.Tap()
    .onEnd((e) => {
      crosshairVisible.value = true;
      crosshairX.value = e.x;
      runOnJS(updateCrosshair)(e.x);
    });

  const composed = Gesture.Simultaneous(panGesture, tapGesture);

  const crosshairLineStyle = useAnimatedStyle(() => ({
    position: "absolute",
    left: crosshairX.value,
    top: PAD_T,
    bottom: PAD_B,
    width: 1,
    backgroundColor: theme.textSecondary,
    opacity: crosshairVisible.value ? 0.5 : 0,
  }));

  const dotIdx = crosshairInfo?.idx ?? -1;
  const dotX = dotIdx >= 0 ? toX(dotIdx) : -100;
  const dotY = dotIdx >= 0 ? toY(candles[dotIdx]?.close ?? 0) : -100;

  const dotStyle = useAnimatedStyle(() => ({
    position: "absolute",
    left: dotX - 5,
    top: dotY - 5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: color,
    borderWidth: 2,
    borderColor: theme.background,
    opacity: crosshairVisible.value ? 1 : 0,
  }));

  const Svg = require("react-native-svg").Svg;
  const Path = require("react-native-svg").Path;
  const Defs = require("react-native-svg").Defs;
  const LinearGradient = require("react-native-svg").LinearGradient;
  const Stop = require("react-native-svg").Stop;
  const Line = require("react-native-svg").Line;
  const Text2 = require("react-native-svg").Text;

  const priceLabels = [maxClose, (maxClose + minClose) / 2, minClose];

  return (
    <View>
      {crosshairInfo && (
        <View style={[styles.ohlcvTooltip, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.ohlcvDate, { color: theme.textSecondary }]}>{crosshairInfo.date}</Text>
          <View style={styles.ohlcvRow}>
            <Text style={[styles.ohlcvLabel, { color: theme.textSecondary }]}>O</Text>
            <Text style={[styles.ohlcvVal, { color: theme.text }]}>{crosshairInfo.open.toFixed(3)}</Text>
            <Text style={[styles.ohlcvLabel, { color: theme.textSecondary }]}>H</Text>
            <Text style={[styles.ohlcvVal, { color: theme.tint }]}>{crosshairInfo.high.toFixed(3)}</Text>
            <Text style={[styles.ohlcvLabel, { color: theme.textSecondary }]}>L</Text>
            <Text style={[styles.ohlcvVal, { color: theme.negative }]}>{crosshairInfo.low.toFixed(3)}</Text>
            <Text style={[styles.ohlcvLabel, { color: theme.textSecondary }]}>C</Text>
            <Text style={[styles.ohlcvVal, { color, fontFamily: "Inter_700Bold" }]}>{crosshairInfo.close.toFixed(3)}</Text>
          </View>
          <Text style={[styles.ohlcvVol, { color: theme.textSecondary }]}>
            Vol: {(crosshairInfo.volume / 1000).toFixed(0)}K
          </Text>
        </View>
      )}

      <GestureDetector gesture={composed}>
        <View
          style={[styles.chartSvgContainer, { height: CHART_H }]}
          onLayout={(e: LayoutChangeEvent) => setChartW(e.nativeEvent.layout.width)}
        >
          <Svg width="100%" height={CHART_H} viewBox={`0 0 ${chartW} ${CHART_H}`} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={color} stopOpacity="0.25" />
                <Stop offset="100%" stopColor={color} stopOpacity="0.02" />
              </LinearGradient>
            </Defs>

            {priceLabels.map((price, i) => {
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
                    x={chartW - PAD_R + 2}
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

            <Path d={areaPath} fill="url(#areaGrad)" />
            <Path
              d={linePath}
              stroke={color}
              strokeWidth="1.8"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          <Animated.View style={crosshairLineStyle} />
          <Animated.View style={dotStyle} />
        </View>
      </GestureDetector>
    </View>
  );
}

function StatRow({ label, value, theme }: { label: string; value: string; theme: typeof Colors.dark }) {
  return (
    <View style={[styles.statRow, { borderBottomColor: theme.border }]}>
      <Text style={[styles.statLabel, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{label}</Text>
      <Text style={[styles.statValue, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>{value}</Text>
    </View>
  );
}

function IndicatorChip({
  label,
  value,
  color,
  theme,
}: {
  label: string;
  value: string;
  color?: string;
  theme: typeof Colors.dark;
}) {
  return (
    <View style={[styles.indChip, { backgroundColor: theme.backgroundTertiary }]}>
      <Text style={[styles.indLabel, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{label}</Text>
      <Text style={[styles.indValue, { color: color ?? theme.text, fontFamily: "Inter_700Bold" }]}>{value}</Text>
    </View>
  );
}

export default function StockDetailScreen() {
  const { symbol } = useLocalSearchParams<{ symbol: string }>();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [period, setPeriod] = useState<Period>("3m");
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const { data: stockDetail, isLoading: stockLoading } = useGetStockDetail(symbol ?? "", { period: period as GetStockDetailPeriod });
  const { data: indicators } = useGetStockIndicators(symbol ?? "", { period }) as { data: TechnicalIndicators | undefined };
  const { data: watchlist, refetch: refetchWatchlist } = useGetWatchlist({});
  const { mutate: addToWatchlist } = useAddToWatchlist();
  const { mutate: removeFromWatchlist } = useRemoveFromWatchlist();

  const typed = stockDetail as StockDetail | undefined;
  const stock: Stock | undefined = typed?.stock;
  const history: Ohlcv[] = typed?.history ?? [];

  const isInWatchlist = useMemo(
    () => (watchlist ?? []).some((w) => w.symbol === symbol),
    [watchlist, symbol]
  );

  const candles: Ohlcv[] = useMemo(() => history.slice(-90), [history]);

  const isPositive = (stock?.changePercent ?? 0) >= 0;
  const chartColor = isPositive ? theme.tint : theme.negative;

  const signals: TechnicalIndicatorsCurrentSignals | undefined = indicators?.currentSignals;
  const lastBB: TechnicalIndicatorsBollingerBandsItem | undefined = indicators?.bollingerBands?.slice(-1)[0];

  const handleWatchlist = () => {
    if (!symbol) return;
    if (isInWatchlist) {
      Alert.alert("Remove from Watchlist", `Remove ${symbol} from your watchlist?`, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => removeFromWatchlist({ symbol }, { onSuccess: () => refetchWatchlist() }),
        },
      ]);
    } else {
      addToWatchlist(
        { data: { symbol } },
        {
          onSuccess: () => refetchWatchlist(),
          onError: () => Alert.alert("Error", "Failed to add to watchlist"),
        }
      );
    }
  };

  if (stockLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Ionicons name="hourglass-outline" size={32} color={theme.textSecondary} />
      </View>
    );
  }

  if (!stock) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorText, { color: theme.textSecondary }]}>Stock not found</Text>
        <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: theme.card }]}>
          <Text style={[styles.backBtnText, { color: theme.tint }]}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.header, { paddingTop: topInset + 8, backgroundColor: theme.backgroundSecondary, borderBottomColor: theme.border }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="chevron-back" size={24} color={theme.tint} />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={[styles.symbolTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>{symbol}</Text>
              <Text style={[styles.sectorTitle, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{stock.sector}</Text>
            </View>
            <Pressable onPress={handleWatchlist} hitSlop={12}>
              <Ionicons
                name={isInWatchlist ? "star" : "star-outline"}
                size={24}
                color={isInWatchlist ? "#F59E0B" : theme.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 20 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.priceSection, { backgroundColor: theme.backgroundSecondary, borderBottomColor: theme.border }]}>
            <Text style={[styles.stockNameBig, { color: theme.text, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>{stock.name}</Text>
            <View style={styles.priceRow}>
              <Text style={[styles.priceBig, { color: theme.text, fontFamily: "Inter_700Bold" }]}>
                {stock.price.toFixed(3)}
                <Text style={[styles.currency, { color: theme.textSecondary }]}> OMR</Text>
              </Text>
              <View style={[styles.changePill, { backgroundColor: isPositive ? "rgba(0,200,150,0.12)" : "rgba(255,69,96,0.12)" }]}>
                <Ionicons name={isPositive ? "caret-up" : "caret-down"} size={14} color={chartColor} />
                <Text style={[styles.changeVal, { color: chartColor, fontFamily: "Inter_700Bold" }]}>
                  {stock.change >= 0 ? "+" : ""}{stock.change.toFixed(3)} ({Math.abs(stock.changePercent).toFixed(2)}%)
                </Text>
              </View>
            </View>
            {stock.isSimulated && (
              <View style={styles.simulatedTag}>
                <Ionicons name="warning-outline" size={12} color="#F59E0B" />
                <Text style={[styles.simulatedTagText, { fontFamily: "Inter_400Regular" }]}>Estimated price — live feed unavailable</Text>
              </View>
            )}
          </View>

          <View style={styles.chartSection}>
            <View style={styles.periodRow}>
              {PERIODS.map((p) => (
                <Pressable
                  key={p.value}
                  onPress={() => setPeriod(p.value)}
                  style={[
                    styles.periodBtn,
                    {
                      backgroundColor: period === p.value ? theme.tint : theme.backgroundSecondary,
                      borderColor: period === p.value ? theme.tint : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.periodText, { color: period === p.value ? "#fff" : theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={[styles.chartContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {candles.length > 0 ? (
                <>
                  <InteractiveOHLCVChart candles={candles} color={chartColor} theme={theme} />
                  <View style={styles.chartFooter}>
                    <Text style={[styles.chartFooterText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                      {candles[0]?.date}
                    </Text>
                    <Text style={[styles.chartFooterHint, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                      drag to inspect
                    </Text>
                    <Text style={[styles.chartFooterText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                      {candles[candles.length - 1]?.date}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.noChart}>
                  <Ionicons name="analytics-outline" size={24} color={theme.textSecondary} />
                </View>
              )}
            </View>
          </View>

          {signals && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>TECHNICAL INDICATORS</Text>
              <View style={styles.indGrid}>
                <IndicatorChip
                  label="RSI"
                  value={signals.rsi.toFixed(1)}
                  color={signals.rsi > 70 ? theme.negative : signals.rsi < 30 ? theme.tint : theme.warning}
                  theme={theme}
                />
                <IndicatorChip
                  label="MACD"
                  value={signals.macdSignal.toUpperCase()}
                  color={signals.macdSignal === "bullish" ? theme.tint : signals.macdSignal === "bearish" ? theme.negative : theme.warning}
                  theme={theme}
                />
                <IndicatorChip
                  label="Trend"
                  value={signals.trendSignal.toUpperCase()}
                  color={signals.trendSignal === "uptrend" ? theme.tint : signals.trendSignal === "downtrend" ? theme.negative : theme.warning}
                  theme={theme}
                />
                <IndicatorChip
                  label="BB"
                  value={signals.bbSignal.toUpperCase()}
                  color={signals.bbSignal === "oversold" ? theme.tint : signals.bbSignal === "overbought" ? theme.negative : theme.warning}
                  theme={theme}
                />
              </View>

              {lastBB && (
                <View style={[styles.bbCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Text style={[styles.bbTitle, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>Bollinger Bands</Text>
                  <View style={styles.bbRow}>
                    <View style={styles.bbItem}>
                      <Text style={[styles.bbLabel, { color: theme.textSecondary }]}>Upper</Text>
                      <Text style={[styles.bbValue, { color: theme.negative, fontFamily: "Inter_700Bold" }]}>{lastBB.upper.toFixed(3)}</Text>
                    </View>
                    <View style={styles.bbItem}>
                      <Text style={[styles.bbLabel, { color: theme.textSecondary }]}>Middle</Text>
                      <Text style={[styles.bbValue, { color: theme.warning, fontFamily: "Inter_700Bold" }]}>{lastBB.middle.toFixed(3)}</Text>
                    </View>
                    <View style={styles.bbItem}>
                      <Text style={[styles.bbLabel, { color: theme.textSecondary }]}>Lower</Text>
                      <Text style={[styles.bbValue, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{lastBB.lower.toFixed(3)}</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>STOCK DETAILS</Text>
            <View style={[styles.statsCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <StatRow label="Symbol" value={stock.symbol} theme={theme} />
              <StatRow label="52W High" value={stock.high52w !== undefined ? `${stock.high52w.toFixed(3)} OMR` : "—"} theme={theme} />
              <StatRow label="52W Low" value={stock.low52w !== undefined ? `${stock.low52w.toFixed(3)} OMR` : "—"} theme={theme} />
              <StatRow label="Volume" value={stock.volume.toLocaleString()} theme={theme} />
              <StatRow label="Market Cap" value={stock.marketCap !== undefined ? `${(stock.marketCap / 1e6).toFixed(0)}M OMR` : "—"} theme={theme} />
            </View>
          </View>
        </ScrollView>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { fontSize: 16 },
  backBtn: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  backBtnText: { fontSize: 15 },
  header: { borderBottomWidth: 1, paddingHorizontal: 16, paddingBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerCenter: { flex: 1, alignItems: "center" },
  symbolTitle: { fontSize: 18 },
  sectorTitle: { fontSize: 12, marginTop: 1 },
  scroll: { paddingBottom: 40 },
  priceSection: { paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1 },
  stockNameBig: { fontSize: 16, marginBottom: 8 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  priceBig: { fontSize: 34 },
  currency: { fontSize: 16 },
  changePill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 4 },
  changeVal: { fontSize: 14 },
  simulatedTag: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8 },
  simulatedTagText: { fontSize: 11, color: "#F59E0B" },
  chartSection: { padding: 16 },
  periodRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  periodBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  periodText: { fontSize: 12 },
  chartContainer: { borderRadius: 14, borderWidth: 1, padding: 12, overflow: "hidden" },
  chartSvgContainer: { width: "100%", overflow: "hidden" },
  chartFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  chartFooterText: { fontSize: 10 },
  chartFooterHint: { fontSize: 9, opacity: 0.5 },
  noChart: { height: CHART_H, alignItems: "center", justifyContent: "center" },
  ohlcvTooltip: {
    flexDirection: "column",
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8,
  },
  ohlcvDate: { fontSize: 10, marginBottom: 4, fontFamily: "Inter_400Regular" },
  ohlcvRow: { flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" },
  ohlcvLabel: { fontSize: 10 },
  ohlcvVal: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  ohlcvVol: { fontSize: 10, marginTop: 4 },
  section: { paddingHorizontal: 16, marginBottom: 20 },
  sectionTitle: { fontSize: 11, letterSpacing: 1, marginBottom: 10 },
  indGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 },
  indChip: { borderRadius: 12, padding: 12, minWidth: "45%", flex: 1 },
  indLabel: { fontSize: 11, marginBottom: 4 },
  indValue: { fontSize: 16 },
  bbCard: { borderRadius: 14, borderWidth: 1, padding: 14 },
  bbTitle: { fontSize: 13, marginBottom: 10 },
  bbRow: { flexDirection: "row", justifyContent: "space-around" },
  bbItem: { alignItems: "center" },
  bbLabel: { fontSize: 11, marginBottom: 4 },
  bbValue: { fontSize: 15 },
  statsCard: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  statRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  statLabel: { fontSize: 14 },
  statValue: { fontSize: 14 },
});
