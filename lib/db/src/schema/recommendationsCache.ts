import { pgTable, text, serial, timestamp, jsonb } from "drizzle-orm/pg-core";

export const recommendationsCacheTable = pgTable("recommendations_cache", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull().unique(),
  data: jsonb("data").notNull(),
  generatedAt: timestamp("generated_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export type RecommendationsCacheItem = typeof recommendationsCacheTable.$inferSelect;
