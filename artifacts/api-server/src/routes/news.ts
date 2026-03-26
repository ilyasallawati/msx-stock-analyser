import { Router, type IRouter } from "express";
import { getNews } from "../lib/newsData";

const router: IRouter = Router();

router.get("/news", (req, res) => {
  const limit = parseInt((req.query.limit as string) || "20", 10);
  const news = getNews(limit);
  res.json(news);
});

export default router;
