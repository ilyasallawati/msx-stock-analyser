import { Router, type IRouter } from "express";
import { db, watchlistTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getStock } from "../lib/msxData";

const router: IRouter = Router();

router.get("/watchlist", async (req, res) => {
  try {
    const entries = await db.select().from(watchlistTable).orderBy(watchlistTable.addedAt);
    const enriched = await Promise.all(
      entries.map(async (entry) => ({
        ...entry,
        addedAt: entry.addedAt.toISOString(),
        stock: (await getStock(entry.symbol)) ?? null,
      }))
    );
    res.json(enriched);
  } catch (err) {
    req.log?.error({ err }, "Error fetching watchlist");
    res.status(500).json({ error: "Failed to fetch watchlist" });
  }
});

router.post("/watchlist", async (req, res) => {
  const { symbol } = req.body as { symbol?: string };
  if (!symbol) {
    res.status(400).json({ error: "symbol is required" });
    return;
  }

  const stock = await getStock(symbol);
  if (!stock) {
    res.status(404).json({ error: "Stock not found" });
    return;
  }

  try {
    const existing = await db.select().from(watchlistTable).where(eq(watchlistTable.symbol, symbol.toUpperCase()));
    if (existing.length > 0) {
      res.status(409).json({ error: "Already in watchlist" });
      return;
    }

    const [entry] = await db.insert(watchlistTable).values({ symbol: symbol.toUpperCase() }).returning();
    res.status(201).json({
      ...entry,
      addedAt: entry.addedAt.toISOString(),
      stock,
    });
  } catch (err) {
    req.log?.error({ err }, "Error adding to watchlist");
    res.status(500).json({ error: "Failed to add to watchlist" });
  }
});

router.delete("/watchlist/:symbol", async (req, res) => {
  const { symbol } = req.params;
  try {
    await db.delete(watchlistTable).where(eq(watchlistTable.symbol, symbol.toUpperCase()));
    res.json({ success: true });
  } catch (err) {
    req.log?.error({ err }, "Error removing from watchlist");
    res.status(500).json({ error: "Failed to remove from watchlist" });
  }
});

export default router;
