import cors from "cors";
import express from "express";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./lib/error-handler";
import router from "./routes";

export const app = express();

// The frontend runs on another port, so the browser needs permission to call the API
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173" }));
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