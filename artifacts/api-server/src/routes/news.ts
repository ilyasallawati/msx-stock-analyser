import { Router, type IRouter } from "express";
import { fetchLiveNews, getNews } from "../lib/newsData";
import { db } from "@workspace/db";
import { newsCacheTable } from "@workspace/db";
import { logger } from "../lib/logger";
import { desc } from "drizzle-orm";

const router: IRouter = Router();

const DB_REFRESH_TTL_MS = 30 * 60 * 1000;
let isRefreshing = false;
let lastRefreshAttempt = 0;

async function refreshNewsCache(): Promise<void> {
  if (isRefreshing) return;
  const now = Date.now();
  if (now - lastRefreshAttempt < 60_000) return;
  isRefreshing = true;
  lastRefreshAttempt = now;
  try {
    const newest = await db
      .select()
      .from(newsCacheTable)
      .orderBy(desc(newsCacheTable.cachedAt))
      .limit(1);
    const lastTs: number =
      newest.length > 0 && newest[0].cachedAt
        ? new Date(newest[0].cachedAt).getTime()
        : 0;

    if (Date.now() - lastTs < DB_REFRESH_TTL_MS) return;

    const articles = await fetchLiveNews();
    await db.delete(newsCacheTable).catch((err: unknown) => {
      logger.warn({ err }, "Failed to clear stale news cache rows");
    });
    for (const article of articles.slice(0, 50)) {
      await db
        .insert(newsCacheTable)
        .values({ articleId: article.id, data: article })
        .onConflictDoNothing()
        .catch((err: unknown) => {
          logger.warn({ err, articleId: article.id }, "Failed to insert news cache row");
        });
    }
    logger.info({ count: articles.length }, "News cache refreshed from live feeds");
  } catch (err) {
    logger.warn({ err }, "Failed to refresh news cache — serving existing cache");
  } finally {
    isRefreshing = false;
  }
}

refreshNewsCache();

router.get("/news", async (req, res) => {
  const rawLimit = parseInt((req.query.limit as string) || "20", 10);
  const limit = Number.isNaN(rawLimit) || rawLimit < 1 ? 20 : Math.min(rawLimit, 50);

  try {
    const cached = await db
      .select()
      .from(newsCacheTable)
      .orderBy(desc(newsCacheTable.cachedAt))
      .limit(limit);
    if (cached.length > 0) {
      const articles = cached.map((row) => row.data);
      res.json(articles);
      refreshNewsCache().catch((err: unknown) => {
        logger.warn({ err }, "Background news refresh failed");
      });
      return;
    }
  } catch (err) {
    logger.warn({ err }, "DB news cache read failed — trying live fetch");
  }

  try {
    const liveArticles = await fetchLiveNews();
    res.json(liveArticles.slice(0, limit));
  } catch (err) {
    logger.error({ err }, "Live news fetch also failed — using static fallback");
    res.json(getNews(limit));
  }
});

export default router;
