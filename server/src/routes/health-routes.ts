import { Router } from "express";

export function healthRoutes(getState: () => Record<string, unknown>): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok", ...getState() });
  });

  return router;
}
