import { Ionicons } from "@expo/vector-icons";
import {
  useGetStocks,
  useGetStockIndicators,
  Stock,
  TechnicalIndicators,
  TechnicalIndicatorsCurrentSignals,
  TechnicalIndicatorsBollingerBandsItem,
  TechnicalIndicatorsVolumeBarsItem,
} from "@workspace/api-client-react";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

type Period = "1m" | "3m" | "6m" | "1y";
const PERIODS: Period[] = ["1m", "3m", "6m", "1y"];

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
        <View style={[styles.gaugeZones]}>
          <View style={{ flex: 30, backgroundColor: "rgba(0,200,150,0.3)", borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
          <View style={{ flex: 40, backgroundColor: "rgba(255,165,0,0.15)" }} />
          <View style={{ flex: 30, backgroundColor: "rgba(255,69,96,0.3)", borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
        </View>
        <View style={[styles.gaugeIndicatorTrack]}>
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

function VolumeChart({ bars, theme }: { bars: TechnicalIndicatorsVolumeBarsItem[]; theme: typeof Colors.dark }) {
  if (!bars.length) return null;
  const W = 200;
  const H = 40;
  const barW = Math.max(1, W / bars.length - 1);
  const maxVol = Math.max(...bars.map((b) => b.volume));

  const Svg = require("react-native-svg").Svg;
  const Rect = require("react-native-svg").Rect;
  const lastVol = bars[bars.length - 1];

  return (
    <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.chartHeader}>
        <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>Volume</Text>
        <Text style={[styles.chartValue, { color: theme.textSecondary, fontFamily: "Inter_700Bold" }]}>
          {lastVol ? (lastVol.volume / 1000).toFixed(0) + "K" : ""}
        </Text>
      </View>
      <Svg width={W} height={H} style={styles.miniChart}>
        {bars.map((bar, i) => {
          const barH = Math.max(2, (bar.volume / maxVol) * H);
          return (
            <Rect
              key={bar.date}
              x={i * (W / bars.length)}
              y={H - barH}
              width={barW}
              height={barH}
              fill={bar.direction === "up" ? theme.tint : theme.negative}
              opacity={0.8}
            />
          );
        })}
      </Svg>
    </View>
  );
}

function MiniChart({ data, color }: { data: number[]; color: string }) {
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const W = 200;
  const H = 50;

  const points = data.map((v, i) => ({
    x: (i / (data.length - 1)) * W,
    y: H - ((v - min) / range) * H,
  }));

  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  const Svg = require("react-native-svg").Svg;
  const Path = require("react-native-svg").Path;

  return (
    <Svg width={W} height={H} style={styles.miniChart}>
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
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

  const { data: stocks } = useGetStocks({});
  const { data: indicators, isLoading } = useGetStockIndicators(selectedSymbol, { period }) as { data: TechnicalIndicators | undefined; isLoading: boolean };

  const selectedStock: Stock | undefined = stocks?.find((s) => s.symbol === selectedSymbol);

  const rsiValues = (indicators?.rsi ?? []).map((r) => r.value);
  const macdValues = (indicators?.macd ?? []).map((m) => m.macd);
  const sma20Values = (indicators?.sma20 ?? []).map((s) => s.value);
  const ema50Values = (indicators?.ema50 ?? []).map((s) => s.value);
  const sma200Values = (indicators?.sma200 ?? []).map((s) => s.value);
  const ema200Values = (indicators?.ema200 ?? []).map((s) => s.value);
  const volumeBars: TechnicalIndicatorsVolumeBarsItem[] = indicators?.volumeBars ?? [];
  const lastBB: TechnicalIndicatorsBollingerBandsItem | undefined = indicators?.bollingerBands?.slice(-1)[0];
  const bbMiddle = (indicators?.bollingerBands ?? []).map((b) => b.middle);

  const signals: TechnicalIndicatorsCurrentSignals | undefined = indicators?.currentSignals;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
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

      {/* Stock picker dropdown */}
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
            {/* Current Signals */}
            {signals && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>CURRENT SIGNALS</Text>
                <View style={styles.signalsGrid}>
                  <SignalBadge label="MACD" value={signals.macdSignal} theme={theme} />
                  <SignalBadge label="Trend" value={signals.trendSignal} theme={theme} />
                  <SignalBadge label="BB" value={signals.bbSignal} theme={theme} />
                </View>
              </View>
            )}

            {/* RSI Gauge */}
            {signals && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>MOMENTUM</Text>
                <RSIGauge value={signals.rsi} theme={theme} />
              </View>
            )}

            {/* Mini Charts */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>INDICATORS</Text>

              {rsiValues.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>RSI (14)</Text>
                    <Text style={[styles.chartValue, { color: theme.warning, fontFamily: "Inter_700Bold" }]}>
                      {rsiValues[rsiValues.length - 1]?.toFixed(1)}
                    </Text>
                  </View>
                  <MiniChart data={rsiValues.slice(-60)} color={theme.warning} />
                </View>
              )}

              {macdValues.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>MACD</Text>
                    <Text style={[styles.chartValue, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>
                      {macdValues[macdValues.length - 1]?.toFixed(4)}
                    </Text>
                  </View>
                  <MiniChart data={macdValues.slice(-60)} color={theme.tint} />
                </View>
              )}

              {sma20Values.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>SMA 20 / SMA 50</Text>
                    <Text style={[styles.chartValue, { color: "#A78BFA", fontFamily: "Inter_700Bold" }]}>
                      {sma20Values[sma20Values.length - 1]?.toFixed(3)} OMR
                    </Text>
                  </View>
                  <MiniChart data={sma20Values.slice(-60)} color="#A78BFA" />
                </View>
              )}

              {ema50Values.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>EMA 50</Text>
                    <Text style={[styles.chartValue, { color: "#34D399", fontFamily: "Inter_700Bold" }]}>
                      {ema50Values[ema50Values.length - 1]?.toFixed(3)} OMR
                    </Text>
                  </View>
                  <MiniChart data={ema50Values.slice(-60)} color="#34D399" />
                </View>
              )}

              {bbMiddle.length > 0 && lastBB && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>Bollinger Bands</Text>
                    <View style={styles.bbValues}>
                      <Text style={[styles.chartValue, { color: theme.negative, fontFamily: "Inter_600SemiBold", fontSize: 11 }]}>
                        U: {lastBB.upper.toFixed(3)}
                      </Text>
                      <Text style={[styles.chartValue, { color: "#F59E0B", fontFamily: "Inter_600SemiBold", fontSize: 11 }]}>
                        L: {lastBB.lower.toFixed(3)}
                      </Text>
                    </View>
                  </View>
                  <MiniChart data={bbMiddle.slice(-60)} color="#F59E0B" />
                </View>
              )}

              {sma200Values.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>SMA 200</Text>
                    <Text style={[styles.chartValue, { color: "#60A5FA", fontFamily: "Inter_700Bold" }]}>
                      {sma200Values[sma200Values.length - 1]?.toFixed(3)} OMR
                    </Text>
                  </View>
                  <MiniChart data={sma200Values.slice(-60)} color="#60A5FA" />
                </View>
              )}

              {ema200Values.length > 0 && (
                <View style={[styles.chartCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.chartHeader}>
                    <Text style={[styles.chartName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>EMA 200</Text>
                    <Text style={[styles.chartValue, { color: "#F472B6", fontFamily: "Inter_700Bold" }]}>
                      {ema200Values[ema200Values.length - 1]?.toFixed(3)} OMR
                    </Text>
                  </View>
                  <MiniChart data={ema200Values.slice(-60)} color="#F472B6" />
                </View>
              )}

              {volumeBars.length > 0 && (
                <VolumeChart bars={volumeBars.slice(-60)} theme={theme} />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  headerTitle: { fontSize: 28, marginBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stockPicker: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 6, flex: 1 },
  stockPickerText: { fontSize: 14 },
  stockPickerName: { fontSize: 12, flex: 1 },
  periodRow: { flexDirection: "row", borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  periodText: { fontSize: 11 },
  pickerDropdown: { marginHorizontal: 20, borderRadius: 12, borderWidth: 1, marginBottom: 8, zIndex: 100 },
  pickerItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, gap: 10, borderBottomWidth: 1 },
  pickerSymbol: { fontSize: 13, width: 50 },
  pickerName: { flex: 1, fontSize: 13 },
  scroll: { paddingHorizontal: 16 },
  section: { marginBottom: 20 },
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
  chartCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  chartHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  chartName: { fontSize: 14 },
  chartValue: { fontSize: 14 },
  bbValues: { flexDirection: "row", gap: 8 },
  miniChart: { alignSelf: "center" },
  loadingCenter: { paddingTop: 60, alignItems: "center", gap: 12 },
  loadingText: { fontSize: 14 },
});
