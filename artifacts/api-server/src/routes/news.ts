import { Router, type IRouter } from "express";
import { getNews } from "../lib/newsData";
import { db } from "@workspace/db";
import { newsCacheTable } from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();

async function seedNewsCacheIfEmpty() {
  try {
    const existing = await db.select().from(newsCacheTable).limit(1);
    if (existing.length > 0) return;

    const articles = getNews(50);
    for (const article of articles) {
      await db
        .insert(newsCacheTable)
        .values({ articleId: article.id, data: article })
        .onConflictDoNothing()
        .catch(() => {});
    }
  } catch (err) {
    logger.warn({ err }, "Failed to seed news cache");
  }
}

seedNewsCacheIfEmpty();

router.get("/news", async (req, res) => {
  const limit = parseInt((req.query.limit as string) || "20", 10);

  try {
    const cached = await db
      .select()
      .from(newsCacheTable)
      .limit(Math.min(limit, 50));

    if (cached.length > 0) {
      const articles = cached.map((row) => row.data);
      res.json(articles);
      return;
    }
  } catch (err) {
    logger.warn({ err }, "DB news cache read failed, falling back to in-memory");
  }

  const news = getNews(limit);
  res.json(news);
});

export default router;
