import { Router } from "express";
import { EventStore } from "../core/event-store";

export function dataRoutes(store: EventStore): Router {
  const router = Router();

  router.get("/data", (req, res) => {
    const limit = Number(req.query.limit || 50);
    res.json(store.snapshot(Math.min(limit, 200)));
  });

  return router;
}
