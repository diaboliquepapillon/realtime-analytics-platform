import { Router } from "express";
import { StreamController } from "../services/stream-controller";

export function controlRoutes(stream: StreamController): Router {
  const router = Router();

  router.post("/control/start", (_req, res) => {
    stream.start();
    res.json({ status: "started" });
  });

  router.post("/control/stop", (_req, res) => {
    stream.stop();
    res.json({ status: "stopped" });
  });

  return router;
}
