import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import { claimNotificationJob, skipDisabledNotificationJob } from "./notification-outbox";
import { connectDatabase, initializeDatabase } from "./database";

export async function processNotificationBatch(db: Awaited<ReturnType<typeof connectDatabase>>["db"], workerId: string, limit = 20) {
  let processed = 0;
  for (; processed < limit; processed++) {
    const job = await claimNotificationJob(db, workerId);
    if (!job) break;
    // No external transport is activated in this release. Marking an item skipped
    // is explicit and durable; it is safer than silently discarding or retrying.
    await skipDisabledNotificationJob(db, String(job.id), workerId);
  }
  return processed;
}

async function main() {
  if (existsSync("../.env.local")) loadEnvFile("../.env.local");
  if (process.env.NOTIFICATION_WORKER_ENABLED !== "true") throw new Error("Notification worker is disabled. Set NOTIFICATION_WORKER_ENABLED=true only for an approved environment.");
  const { client, db } = await connectDatabase();
  const workerId = `worker-${randomUUID()}`;
  const interval = Math.max(1_000, Math.min(300_000, Number(process.env.NOTIFICATION_WORKER_INTERVAL_MS) || 30_000));
  let stopping = false;
  const stop = () => { stopping = true; };
  process.once("SIGINT", stop); process.once("SIGTERM", stop);
  try {
    await initializeDatabase(db);
    while (!stopping) {
      await processNotificationBatch(db, workerId);
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  } finally { await client.close(); }
}

if (process.argv[1]?.endsWith("notification-worker.ts")) void main().catch(error => { console.error(error instanceof Error ? error.message : "Notification worker failed."); process.exitCode = 1; });
