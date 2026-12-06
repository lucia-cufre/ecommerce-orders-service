import express from "express";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./lib/error-handler";
import router from "./routes";

export const app = express();
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: "up" });
  } catch {
    res.status(503).json({ ok: false, database: "down" });
  }
});

app.use(router);

app.use(errorHandler);