import { randomUUID } from "node:crypto";
import type { ClientSession, Db } from "mongodb";
import { timestamp } from "./database";

export type OutboxEvent = {
  eventType: string;
  category: string;
  relatedId: string;
  reference: string | null;
  audience: "admin" | "customer" | "system";
};

/** Durable, idempotent internal delivery queue. It deliberately contains no raw
 * customer message or credential. Provider adapters resolve permitted data at
 * send time after checking consent and current record eligibility. */
export async function queueNotificationEvent(db: Db, session: ClientSession, event: OutboxEvent) {
  const key = `${event.eventType}:${event.audience}:${event.relatedId}`;
  await db.collection("notification_outbox").updateOne({ idempotency_key: key }, { $setOnInsert: {
    id: randomUUID(), idempotency_key: key, event_type: event.eventType, category: event.category,
    related_id: event.relatedId, reference: event.reference, audience: event.audience, channel: null,
    status: "queued", available_at: timestamp(), attempt_count: 0, lease_until: null, worker_id: null,
    failure_code: null, provider_message_id: null, created_at: timestamp(), updated_at: timestamp(),
  } }, { upsert: true, session });
}

/** Atomically lease one due job. A provider worker must record the final result
 * before its lease expires; another worker can safely reclaim an abandoned job. */
export async function claimNotificationJob(db: Db, workerId: string, leaseMs = 60_000) {
  const now = new Date();
  return db.collection("notification_outbox").findOneAndUpdate({
    $or: [
      { status: { $in: ["queued", "retry_scheduled"] }, available_at: { $lte: now.toISOString() } },
      { status: "processing", lease_until: { $lt: now.toISOString() } },
    ],
  }, { $set: { status: "processing", worker_id: workerId, lease_until: new Date(now.getTime() + leaseMs).toISOString(), updated_at: timestamp() }, $inc: { attempt_count: 1 } },
  { sort: { available_at: 1, created_at: 1 }, returnDocument: "after" });
}

export async function skipDisabledNotificationJob(db: Db, id: string, workerId: string) {
  await db.collection("notification_outbox").updateOne({ id, status: "processing", worker_id: workerId }, {
    $set: { status: "skipped", failure_code: "provider_disabled", lease_until: null, updated_at: timestamp() },
  });
}
