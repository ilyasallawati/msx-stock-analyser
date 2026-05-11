import { Ionicons } from "@expo/vector-icons";
import { useGetStocks, Stock } from "@workspace/api-client-react";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

type StockItem = Stock;

function StockCard({ item, theme }: { item: StockItem; theme: typeof Colors.dark }) {
  const isPositive = item.changePercent >= 0;
  const color = isPositive ? theme.tint : theme.negative;

  return (
    <Pressable
      testID={`stock-${item.symbol}`}
      onPress={() => router.push({ pathname: "/stock/[symbol]", params: { symbol: item.symbol } })}
      style={({ pressed }) => [styles.card, { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={styles.cardLeft}>
        <View style={[styles.symbolBadge, { backgroundColor: theme.backgroundTertiary }]}>
          <Text style={[styles.symbolText, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>{item.symbol.slice(0, 4)}</Text>
        </View>
        <View style={styles.nameCol}>
          <Text style={[styles.stockName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.sectorText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>{item.sector}</Text>
        </View>
      </View>
      <View style={styles.cardRight}>
        <Text style={[styles.priceText, { color: theme.text, fontFamily: "Inter_700Bold" }]}>{item.price.toFixed(3)}</Text>
        <View style={[styles.changeBadge, { backgroundColor: isPositive ? "rgba(0,200,150,0.12)" : "rgba(255,69,96,0.12)" }]}>
          <Ionicons name={isPositive ? "caret-up" : "caret-down"} size={11} color={color} />
          <Text style={[styles.changeText, { color, fontFamily: "Inter_600SemiBold" }]}>
            {Math.abs(item.changePercent).toFixed(2)}%
          </Text>
        </View>
        {item.marketCap != null && (
          <Text style={[styles.marketCap, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {item.marketCap >= 1e9
              ? `${(item.marketCap / 1e9).toFixed(2)}B`
              : `${(item.marketCap / 1e6).toFixed(0)}M`} OMR
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function SkeletonCard({ theme }: { theme: typeof Colors.dark }) {
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.cardLeft}>
        <View style={[styles.symbolBadge, { backgroundColor: theme.skeleton }]} />
        <View style={styles.nameCol}>
          <View style={[styles.skeletonLine, { width: 120, backgroundColor: theme.skeleton }]} />
          <View style={[styles.skeletonLine, { width: 70, backgroundColor: theme.skeleton, marginTop: 6 }]} />
        </View>
      </View>
      <View style={styles.cardRight}>
        <View style={[styles.skeletonLine, { width: 60, backgroundColor: theme.skeleton }]} />
        <View style={[styles.skeletonLine, { width: 50, backgroundColor: theme.skeleton, marginTop: 6 }]} />
      </View>
    </View>
  );
}

const SECTORS = ["All", "Banking", "Energy", "Telecom", "Investment", "Real Estate", "Industrial"];

export default function MarketScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [search, setSearch] = useState("");
  const [activeSector, setActiveSector] = useState("All");

  const { data: stocks, isLoading, refetch, isRefetching } = useGetStocks({});

  const isSimulated = stocks?.[0]?.isSimulated ?? false;

  const filtered = (stocks ?? []).filter((s) => {
    const matchSearch =
      search.length === 0 ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.symbol.toLowerCase().includes(search.toLowerCase());
    const matchSector = activeSector === "All" || s.sector === activeSector;
    return matchSearch && matchSector;
  });

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topInset + 12 }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerLabel, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>Muscat Stock Exchange</Text>
            <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>Market</Text>
          </View>
          <View style={[styles.liveBadge, { backgroundColor: isSimulated ? "rgba(245,158,11,0.12)" : "rgba(0,200,150,0.12)" }]}>
            <View style={[styles.liveDot, { backgroundColor: isSimulated ? "#F59E0B" : theme.tint }]} />
            <Text style={[styles.liveText, { color: isSimulated ? "#F59E0B" : theme.tint, fontFamily: "Inter_600SemiBold" }]}>
              {isSimulated ? "EST." : "LIVE"}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
          <Ionicons name="search" size={16} color={theme.textSecondary} />
          <TextInput
            placeholder="Search stocks..."
            placeholderTextColor={theme.textSecondary}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: theme.text, fontFamily: "Inter_400Regular" }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={16} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Simulated data notice */}
      {isSimulated && !isLoading && (
        <View style={styles.simulatedBanner}>
          <Ionicons name="warning-outline" size={14} color="#F59E0B" />
          <Text style={styles.simulatedBannerText}>
            Estimated prices — live MSX feed unavailable
          </Text>
        </View>
      )}

      {/* Sector filter */}
      <FlatList
        data={SECTORS}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s}
        contentContainerStyle={styles.sectorList}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setActiveSector(item)}
            style={[
              styles.sectorChip,
              {
                backgroundColor: activeSector === item ? theme.tint : theme.backgroundSecondary,
                borderColor: activeSector === item ? theme.tint : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.sectorChipText,
                {
                  color: activeSector === item ? "#fff" : theme.textSecondary,
                  fontFamily: "Inter_600SemiBold",
                },
              ]}
            >
              {item}
            </Text>
          </Pressable>
        )}
      />

      {/* Stock list */}
      {isLoading ? (
        <FlatList
          data={Array(8).fill(0)}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={[styles.list, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 80 }]}
          renderItem={() => <SkeletonCard theme={theme} />}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(s) => s.symbol}
          contentContainerStyle={styles.list}
          scrollEnabled={!!filtered.length}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.tint} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={36} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>No stocks found</Text>
            </View>
          }
          renderItem={({ item }) => <StockCard item={item as StockItem} theme={theme} />}
          ListFooterComponent={
            <View style={[styles.footer, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 80 }]}>
              <Text style={[styles.footerText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                Built by Ilyas Allawati
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  headerLabel: { fontSize: 12, letterSpacing: 0.5, marginBottom: 2 },
  headerTitle: { fontSize: 28 },
  liveBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 5 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 11, letterSpacing: 1 },
  simulatedBanner: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "rgba(245,158,11,0.08)", borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "rgba(245,158,11,0.3)" },
  simulatedBannerText: { fontSize: 12, color: "#F59E0B", flex: 1, fontFamily: "Inter_400Regular" },
  searchBar: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },
  sectorList: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  sectorChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  sectorChipText: { fontSize: 13 },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  card: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, padding: 14, justifyContent: "space-between" },
  cardLeft: { flexDirection: "row", alignItems: "center", flex: 1, gap: 12 },
  symbolBadge: { width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  symbolText: { fontSize: 12, letterSpacing: 0.5 },
  nameCol: { flex: 1 },
  stockName: { fontSize: 15 },
  sectorText: { fontSize: 12, marginTop: 2 },
  cardRight: { alignItems: "flex-end", gap: 4 },
  priceText: { fontSize: 16 },
  marketCap: { fontSize: 10 },
  changeBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, gap: 2 },
  changeText: { fontSize: 12 },
  skeletonLine: { height: 14, borderRadius: 6 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  footer: { alignItems: "center", paddingTop: 24 },
  footerText: { fontSize: 12, letterSpacing: 0.3 },
});
