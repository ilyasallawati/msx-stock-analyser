import { Ionicons } from "@expo/vector-icons";
import { useGetNews } from "@workspace/api-client-react";
import React, { useState } from "react";
import {
  FlatList,
  Linking,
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

const FILTERS = ["All", "Geopolitics", "Energy & Oil", "Economy", "Banking", "Market", "Global Markets"];

interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url?: string;
  publishedAt: string;
  sentiment: "positive" | "negative" | "neutral";
  relevance: "high" | "medium" | "low";
  category: string;
}

function SentimentPill({ sentiment, theme }: { sentiment: string; theme: typeof Colors.dark }) {
  const config = {
    positive: { color: theme.tint, bg: "rgba(0,200,150,0.1)", icon: "trending-up" as const },
    negative: { color: theme.negative, bg: "rgba(255,69,96,0.1)", icon: "trending-down" as const },
    neutral: { color: theme.textSecondary, bg: theme.backgroundTertiary, icon: "remove" as const },
  };
  const c = config[sentiment as keyof typeof config] ?? config.neutral;

  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Ionicons name={c.icon} size={10} color={c.color} />
    </View>
  );
}

function RelevanceDot({ relevance, theme }: { relevance: string; theme: typeof Colors.dark }) {
  const color =
    relevance === "high" ? theme.tint :
    relevance === "medium" ? theme.warning :
    theme.textSecondary;
  return <View style={[styles.relevanceDot, { backgroundColor: color }]} />;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  return "Just now";
}

function NewsCard({ item, theme }: { item: NewsItem; theme: typeof Colors.dark }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      onPress={() => setExpanded(!expanded)}
      style={({ pressed }) => [styles.card, { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.92 : 1 }]}
    >
      <View style={styles.cardTop}>
        <View style={[styles.categoryBadge, { backgroundColor: theme.backgroundTertiary }]}>
          <Text style={[styles.categoryText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>{item.category}</Text>
        </View>
        <View style={styles.metaRow}>
          <RelevanceDot relevance={item.relevance} theme={theme} />
          <Text style={[styles.timeText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{timeAgo(item.publishedAt)}</Text>
          <SentimentPill sentiment={item.sentiment} theme={theme} />
        </View>
      </View>

      <Text style={[styles.title, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>{item.title}</Text>

      {expanded && (
        <>
          <Text style={[styles.summary, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{item.summary}</Text>
          <View style={styles.sourceRow}>
            <Ionicons name="newspaper-outline" size={12} color={theme.textSecondary} />
            <Text style={[styles.sourceText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{item.source}</Text>
            {item.url && (
              <Pressable onPress={() => item.url && Linking.openURL(item.url)}>
                <Text style={[styles.readMore, { color: theme.tint, fontFamily: "Inter_500Medium" }]}>Read more</Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      <View style={styles.expandRow}>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={14}
          color={theme.textSecondary}
        />
      </View>
    </Pressable>
  );
}

export default function NewsScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const [activeFilter, setActiveFilter] = useState("All");

  const { data: news, isLoading, refetch, isRefetching } = useGetNews({ limit: "20" });

  const filtered = (news ?? []).filter((n) =>
    activeFilter === "All" || (n as any).category === activeFilter
  ) as NewsItem[];

  const highCount = filtered.filter((n) => n.relevance === "high").length;
  const sentimentScore = filtered.length > 0
    ? filtered.filter((n) => n.sentiment === "positive").length / filtered.length
    : 0.5;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12 }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>GCC News</Text>
          <View style={[styles.sentimentSummary, { backgroundColor: sentimentScore > 0.5 ? "rgba(0,200,150,0.12)" : "rgba(255,69,96,0.12)" }]}>
            <Ionicons
              name={sentimentScore > 0.5 ? "trending-up" : "trending-down"}
              size={14}
              color={sentimentScore > 0.5 ? theme.tint : theme.negative}
            />
            <Text style={[styles.sentimentText, { color: sentimentScore > 0.5 ? theme.tint : theme.negative, fontFamily: "Inter_600SemiBold" }]}>
              {Math.round(sentimentScore * 100)}% Positive
            </Text>
          </View>
        </View>
        <Text style={[styles.headerSub, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
          {highCount} high-impact stories
        </Text>
      </View>

      <FlatList
        data={FILTERS}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(f) => f}
        contentContainerStyle={styles.filterList}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setActiveFilter(item)}
            style={[
              styles.filterChip,
              {
                backgroundColor: activeFilter === item ? theme.tint : theme.backgroundSecondary,
                borderColor: activeFilter === item ? theme.tint : theme.border,
              },
            ]}
          >
            <Text style={[styles.filterText, { color: activeFilter === item ? "#fff" : theme.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
              {item}
            </Text>
          </Pressable>
        )}
      />

      {isLoading ? (
        <View style={styles.center}>
          <Ionicons name="hourglass-outline" size={28} color={theme.textSecondary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          scrollEnabled={!!filtered.length}
          contentContainerStyle={[styles.list, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 }]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.tint} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="newspaper-outline" size={36} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>No news for this category</Text>
            </View>
          }
          renderItem={({ item }) => <NewsCard item={item} theme={theme} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  headerTitle: { fontSize: 28 },
  headerSub: { fontSize: 13 },
  sentimentSummary: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  sentimentText: { fontSize: 12 },
  filterList: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  filterText: { fontSize: 13 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  categoryText: { fontSize: 11 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  relevanceDot: { width: 6, height: 6, borderRadius: 3 },
  timeText: { fontSize: 11 },
  pill: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 14, lineHeight: 20 },
  summary: { fontSize: 13, lineHeight: 19, marginTop: 8 },
  sourceRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  sourceText: { fontSize: 11, flex: 1 },
  readMore: { fontSize: 11 },
  expandRow: { alignItems: "center", marginTop: 6 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15 },
});
