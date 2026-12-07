import "dotenv/config";
import { expireOrders } from "./jobs/expire-orders";
import { processOutbox } from "./jobs/process-outbox";
import { prisma } from "./lib/prisma";

const timers: NodeJS.Timeout[] = [];

// Runs a job every `ms`, never overlapping with its previous run
function every(ms: number, name: string, job: () => Promise<void>) {
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      await job();
    } catch (error) {
      console.error(`[${name}] failed`, error); // the worker keeps running
    } finally {
      running = false;
    }
  };

  run();
  timers.push(setInterval(run, ms));
}

every(30_000, "expire-orders", expireOrders);
every(5_000, "process-outbox", processOutbox);

console.log("Worker started: expire-orders every 30s, process-outbox every 5s");

// Graceful shutdown: stop scheduling new runs and close the DB connection
async function shutdown() {
  timers.forEach(clearInterval);
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
