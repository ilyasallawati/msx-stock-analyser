import { Ionicons } from "@expo/vector-icons";
import {
  useGetRecommendations,
  Recommendation,
  RecommendationSignal,
  RecommendationRiskLevel,
} from "@workspace/api-client-react";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

function SignalIcon({ signal }: { signal: RecommendationSignal }) {
  if (signal === RecommendationSignal.buy) return <Ionicons name="arrow-up-circle" size={28} color="#00C896" />;
  if (signal === RecommendationSignal.sell) return <Ionicons name="arrow-down-circle" size={28} color="#FF4560" />;
  return <Ionicons name="remove-circle" size={28} color="#FFA500" />;
}

function ConfidenceBar({ value, theme }: { value: number; theme: typeof Colors.dark }) {
  const color = value >= 70 ? theme.tint : value >= 50 ? theme.warning : theme.negative;
  return (
    <View style={styles.confContainer}>
      <View style={[styles.confTrack, { backgroundColor: theme.backgroundTertiary }]}>
        <View style={[styles.confFillLeft, { flex: value, backgroundColor: color }]} />
        <View style={{ flex: 100 - value }} />
      </View>
      <Text style={[styles.confText, { color, fontFamily: "Inter_700Bold" }]}>{value}%</Text>
    </View>
  );
}

function RiskBadge({ level, theme }: { level: RecommendationRiskLevel; theme: typeof Colors.dark }) {
  const config = {
    [RecommendationRiskLevel.low]: { color: theme.tint, bg: "rgba(0,200,150,0.1)", label: "LOW RISK" },
    [RecommendationRiskLevel.medium]: { color: theme.warning, bg: "rgba(255,165,0,0.1)", label: "MED RISK" },
    [RecommendationRiskLevel.high]: { color: theme.negative, bg: "rgba(255,69,96,0.1)", label: "HIGH RISK" },
  };
  const c = config[level];
  return (
    <View style={[styles.riskBadge, { backgroundColor: c.bg }]}>
      <Text style={[styles.riskText, { color: c.color, fontFamily: "Inter_600SemiBold" }]}>{c.label}</Text>
    </View>
  );
}

function RecommendationCard({ item, theme }: { item: Recommendation; theme: typeof Colors.dark }) {
  const [expanded, setExpanded] = useState(false);
  const signalColors: Record<RecommendationSignal, { bg: string; border: string; text: string }> = {
    [RecommendationSignal.buy]: { bg: "rgba(0,200,150,0.08)", border: "rgba(0,200,150,0.25)", text: "#00C896" },
    [RecommendationSignal.sell]: { bg: "rgba(255,69,96,0.08)", border: "rgba(255,69,96,0.25)", text: "#FF4560" },
    [RecommendationSignal.hold]: { bg: "rgba(255,165,0,0.08)", border: "rgba(255,165,0,0.25)", text: "#FFA500" },
  };
  const sc = signalColors[item.signal];

  return (
    <Pressable
      onPress={() => setExpanded(!expanded)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.card, borderColor: sc.border, opacity: pressed ? 0.9 : 1 },
      ]}
    >
      <View style={[styles.signalStripe, { backgroundColor: sc.bg }]}>
        <SignalIcon signal={item.signal} />
        <View style={styles.signalInfo}>
          <Text style={[styles.stockName, { color: theme.text, fontFamily: "Inter_700Bold" }]} numberOfLines={1}>{item.stockName}</Text>
          <Text style={[styles.stockSymbol, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{item.symbol}</Text>
        </View>
        <View style={styles.signalRight}>
          <Text style={[styles.signalText, { color: sc.text, fontFamily: "Inter_700Bold" }]}>
            {item.signal.toUpperCase()}
          </Text>
          <RiskBadge level={item.riskLevel} theme={theme} />
        </View>
      </View>

      <View style={styles.confRow}>
        <Text style={[styles.confLabel, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>Confidence</Text>
        <ConfidenceBar value={item.confidence} theme={theme} />
      </View>

      <Text style={[styles.rationale, { color: theme.text, fontFamily: "Inter_400Regular" }]} numberOfLines={expanded ? undefined : 2}>
        {item.rationale}
      </Text>

      {expanded && (
        <View style={styles.expandedContent}>
          <View style={[styles.detailRow, { borderTopColor: theme.border }]}>
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>Technical</Text>
              <Text style={[styles.detailValue, { color: theme.text, fontFamily: "Inter_400Regular" }]}>{item.technicalSummary}</Text>
            </View>
          </View>
          <View style={[styles.detailRow, { borderTopColor: theme.border }]}>
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>News Impact</Text>
              <Text style={[styles.detailValue, { color: theme.text, fontFamily: "Inter_400Regular" }]}>{item.newsSentiment}</Text>
            </View>
          </View>
          {item.priceTarget !== undefined && (
            <View style={[styles.detailRow, { borderTopColor: theme.border }]}>
              <Text style={[styles.detailLabel, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>Price Target</Text>
              <Text style={[styles.priceTarget, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{item.priceTarget.toFixed(3)} OMR</Text>
            </View>
          )}
          <Text style={[styles.genTime, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
            AI-generated • {new Date(item.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>
      )}

      <View style={styles.expandRow}>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={14} color={theme.textSecondary} />
      </View>
    </Pressable>
  );
}

export default function RecommendationsScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const { data: recommendations, isLoading, refetch, isRefetching } = useGetRecommendations({});

  const recs = (recommendations ?? []) as Recommendation[];
  const buyCount = recs.filter((r) => r.signal === RecommendationSignal.buy).length;
  const holdCount = recs.filter((r) => r.signal === RecommendationSignal.hold).length;
  const sellCount = recs.filter((r) => r.signal === RecommendationSignal.sell).length;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12 }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>AI Signals</Text>
          <View style={[styles.aiBadge, { backgroundColor: "rgba(167,139,250,0.12)" }]}>
            <Ionicons name="flash" size={12} color="#A78BFA" />
            <Text style={[styles.aiBadgeText, { fontFamily: "Inter_600SemiBold" }]}>GPT-Powered</Text>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <View style={[styles.summaryChip, { backgroundColor: "rgba(0,200,150,0.1)" }]}>
            <Text style={[styles.summaryChipNum, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{buyCount}</Text>
            <Text style={[styles.summaryChipLabel, { color: theme.tint, fontFamily: "Inter_500Medium" }]}>BUY</Text>
          </View>
          <View style={[styles.summaryChip, { backgroundColor: "rgba(255,165,0,0.1)" }]}>
            <Text style={[styles.summaryChipNum, { color: theme.warning, fontFamily: "Inter_700Bold" }]}>{holdCount}</Text>
            <Text style={[styles.summaryChipLabel, { color: theme.warning, fontFamily: "Inter_500Medium" }]}>HOLD</Text>
          </View>
          <View style={[styles.summaryChip, { backgroundColor: "rgba(255,69,96,0.1)" }]}>
            <Text style={[styles.summaryChipNum, { color: theme.negative, fontFamily: "Inter_700Bold" }]}>{sellCount}</Text>
            <Text style={[styles.summaryChipLabel, { color: theme.negative, fontFamily: "Inter_500Medium" }]}>SELL</Text>
          </View>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <View style={[styles.loadingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="flash" size={28} color="#A78BFA" />
            <Text style={[styles.loadingTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>Analysing MSX Markets</Text>
            <Text style={[styles.loadingSubtitle, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
              AI is processing technical indicators and geopolitical news...
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={recs}
          keyExtractor={(item) => item.symbol}
          scrollEnabled={!!recs.length}
          contentContainerStyle={[styles.list, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 }]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.tint} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="flash-outline" size={40} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>No recommendations yet</Text>
            </View>
          }
          renderItem={({ item }) => <RecommendationCard item={item} theme={theme} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  headerTitle: { fontSize: 28 },
  aiBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  aiBadgeText: { fontSize: 11, color: "#A78BFA" },
  summaryRow: { flexDirection: "row", gap: 12 },
  summaryChip: { flex: 1, borderRadius: 12, padding: 12, alignItems: "center" },
  summaryChipNum: { fontSize: 22 },
  summaryChipLabel: { fontSize: 11, letterSpacing: 0.5 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  loadingCard: { borderRadius: 16, borderWidth: 1, padding: 24, alignItems: "center", gap: 10, maxWidth: 300, width: "100%" },
  loadingTitle: { fontSize: 16, textAlign: "center" },
  loadingSubtitle: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  signalStripe: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  signalInfo: { flex: 1 },
  stockName: { fontSize: 15 },
  stockSymbol: { fontSize: 12, marginTop: 2 },
  signalRight: { alignItems: "flex-end", gap: 4 },
  signalText: { fontSize: 16 },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  riskText: { fontSize: 10 },
  confRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingBottom: 10, gap: 10 },
  confLabel: { fontSize: 12, width: 80 },
  confContainer: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  confTrack: { flex: 1, height: 5, borderRadius: 3, overflow: "hidden", flexDirection: "row" },
  confFillLeft: { height: "100%", borderRadius: 3 },
  confText: { fontSize: 12, width: 36, textAlign: "right" },
  rationale: { fontSize: 13, lineHeight: 19, paddingHorizontal: 14, paddingBottom: 12 },
  expandedContent: { paddingHorizontal: 14, paddingBottom: 12 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderTopWidth: 1, paddingVertical: 8, gap: 8 },
  detailItem: { flex: 1 },
  detailLabel: { fontSize: 11, marginBottom: 2 },
  detailValue: { fontSize: 13, lineHeight: 18 },
  priceTarget: { fontSize: 16 },
  genTime: { fontSize: 10, marginTop: 8 },
  expandRow: { alignItems: "center", paddingBottom: 8 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15 },
});
