import { Router, type IRouter } from "express";
import healthRouter from "./health";
import stocksRouter from "./stocks";
import newsRouter from "./news";
import watchlistRouter from "./watchlist";
import recommendationsRouter from "./recommendations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(stocksRouter);
router.use(newsRouter);
router.use(watchlistRouter);
router.use(recommendationsRouter);

export default router;
