import { pgTable, text, serial, timestamp, jsonb } from "drizzle-orm/pg-core";

export const newsCacheTable = pgTable("news_cache", {
  id: serial("id").primaryKey(),
  articleId: text("article_id").notNull().unique(),
  data: jsonb("data").notNull(),
  cachedAt: timestamp("cached_at").defaultNow().notNull(),
});

export type NewsCacheItem = typeof newsCacheTable.$inferSelect;
