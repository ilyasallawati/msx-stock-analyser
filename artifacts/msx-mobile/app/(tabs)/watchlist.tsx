import { Ionicons } from "@expo/vector-icons";
import { useGetWatchlist, useRemoveFromWatchlist, WatchlistEntry } from "@workspace/api-client-react";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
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

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const { data: watchlist, isLoading, refetch, isRefetching } = useGetWatchlist({});
  const { mutate: removeFromWatchlist } = useRemoveFromWatchlist();

  const handleRemove = (symbol: string) => {
    Alert.alert("Remove from Watchlist", `Remove ${symbol} from your watchlist?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          removeFromWatchlist(
            { symbol },
            { onSuccess: () => refetch() }
          );
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 12 }]}>
        <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>Watchlist</Text>
        <Text style={[styles.headerSub, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
          {(watchlist?.length ?? 0)} stocks tracked
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <Ionicons name="hourglass-outline" size={32} color={theme.textSecondary} />
        </View>
      ) : (
        <FlatList
          data={(watchlist ?? []) as WatchlistEntry[]}
          keyExtractor={(item) => item.symbol}
          scrollEnabled={!!(watchlist?.length)}
          contentContainerStyle={[styles.list, { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 80 }]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.tint} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="star-outline" size={48} color={theme.textSecondary} />
              <Text style={[styles.emptyTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>No stocks yet</Text>
              <Text style={[styles.emptyText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                Add stocks from the Market tab to track them here
              </Text>
              <Pressable
                onPress={() => router.push("/(tabs)/")}
                style={[styles.emptyBtn, { backgroundColor: theme.tint }]}
              >
                <Text style={[styles.emptyBtnText, { fontFamily: "Inter_600SemiBold" }]}>Browse Market</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }: { item: WatchlistEntry }) => {
            const stock = item.stock;
            const isPositive = stock ? stock.changePercent >= 0 : true;
            const color = isPositive ? theme.tint : theme.negative;

            return (
              <Pressable
                onPress={() => router.push({ pathname: "/stock/[symbol]", params: { symbol: item.symbol } })}
                style={({ pressed }) => [styles.card, { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.85 : 1 }]}
              >
                <View style={styles.cardLeft}>
                  <View style={[styles.symbolBadge, { backgroundColor: `${theme.tint}15` }]}>
                    <Text style={[styles.symbolText, { color: theme.tint, fontFamily: "Inter_700Bold" }]}>
                      {item.symbol.slice(0, 4)}
                    </Text>
                  </View>
                  <View style={styles.nameCol}>
                    <Text style={[styles.stockName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>
                      {stock?.name ?? item.symbol}
                    </Text>
                    <Text style={[styles.sectorText, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                      {stock?.sector ?? "—"}
                    </Text>
                  </View>
                </View>
                <View style={styles.cardRight}>
                  {stock ? (
                    <>
                      <Text style={[styles.priceText, { color: theme.text, fontFamily: "Inter_700Bold" }]}>
                        {stock.price.toFixed(3)}
                      </Text>
                      <View style={[styles.changeBadge, { backgroundColor: isPositive ? "rgba(0,200,150,0.12)" : "rgba(255,69,96,0.12)" }]}>
                        <Ionicons name={isPositive ? "caret-up" : "caret-down"} size={11} color={color} />
                        <Text style={[styles.changeText, { color, fontFamily: "Inter_600SemiBold" }]}>
                          {Math.abs(stock.changePercent).toFixed(2)}%
                        </Text>
                      </View>
                    </>
                  ) : null}
                  <Pressable
                    onPress={() => handleRemove(item.symbol)}
                    hitSlop={12}
                    style={{ marginTop: 4 }}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.negative} />
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerTitle: { fontSize: 28 },
  headerSub: { fontSize: 13, marginTop: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  card: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, padding: 14, justifyContent: "space-between" },
  cardLeft: { flexDirection: "row", alignItems: "center", flex: 1, gap: 12 },
  symbolBadge: { width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  symbolText: { fontSize: 12, letterSpacing: 0.5 },
  nameCol: { flex: 1 },
  stockName: { fontSize: 15 },
  sectorText: { fontSize: 12, marginTop: 2 },
  cardRight: { alignItems: "flex-end", gap: 3 },
  priceText: { fontSize: 16 },
  changeBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, gap: 2 },
  changeText: { fontSize: 12 },
  empty: { alignItems: "center", paddingTop: 80, gap: 12, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18 },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 21 },
  emptyBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  emptyBtnText: { color: "#fff", fontSize: 15 },
});
