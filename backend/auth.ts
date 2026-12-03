import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Db, MongoClient } from "mongodb";
import { z } from "zod";
import { CmsError, record, timestamp, writeAtomically } from "./database";

const scrypt = promisify(scryptCallback);
const dummySalt = Buffer.alloc(16);
const dummyHash = Buffer.alloc(64);
export const sessionSeconds = 8 * 60 * 60;
export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const passwordSchema = z.string().min(12).max(72).refine(value => Buffer.byteLength(value) <= 72);
export const emailSchema = z.email().max(254).toLowerCase();
const recoverySeconds = 30 * 60;

interface AdminSession {
  _id: string;
  admin_id: string;
  expires: Date;
  password_version?: string;
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64) as Buffer;
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

export function secretMatches(received: string | undefined, configured: string) {
  return Boolean(received && timingSafeEqual(Buffer.from(digest(received), "hex"), Buffer.from(digest(configured), "hex")));
}

export async function countAttempt(db: Db, category: string, key: string, limit: number, milliseconds: number) {
  const window = Math.floor(Date.now() / milliseconds);
  const row = await db.collection<{ _id: string; expires: Date; count: number }>("rate_limits").findOneAndUpdate(
    { _id: digest([category, key, window].join(":")) },
    { $inc: { count: 1 }, $setOnInsert: { expires: new Date((window + 2) * milliseconds) } },
    { upsert: true, returnDocument: "after" },
  );
  if (!row || row.count > limit) throw new CmsError("P0429", "Please wait before sending another request.", 429);
}

export async function createAdministrator(client: MongoClient, db: Db, input: unknown) {
  const { email, password, displayName } = z.object({
    email: emailSchema, password: passwordSchema, displayName: z.string().trim().min(1).max(100),
  }).parse(input);
  const account = record({ email, ...await hashPassword(password) });
  await writeAtomically(client, db, async session => {
    await db.collection("admin_credentials").insertOne(account, { session });
    await db.collection("admin_profiles").insertOne(record({
      id: account.id, display_name: displayName, is_active: true,
    }), { session });
  });
}

export async function identify(db: Db, raw: string | undefined) {
  const parsed = tokenSchema.safeParse(raw);
  if (!parsed.success) return null;
  return identifySession(db, digest(parsed.data));
}

export async function identifySession(db: Db, hashedToken: string) {
  const session = await db.collection<AdminSession>("admin_sessions").findOne({ _id: hashedToken, expires: { $gt: new Date() } });
  if (!session) return null;
  const profile = await db.collection("admin_profiles").findOne({ id: session.admin_id, is_active: true });
  if (!profile) return null;
  const account = await db.collection("admin_credentials").findOne({ id: session.admin_id }, { projection: { email: 1, password_version: 1 } });
  return account && account.password_version === session.password_version ? { id: String(profile.id), email: String(account.email) } : null;
}

export async function signIn(db: Db, input: unknown) {
  const { email, password } = z.object({ email: emailSchema, password: z.string().min(1).max(512) }).parse(input);
  await countAttempt(db, "login", email, 8, 15 * 60_000);
  const account = await db.collection("admin_credentials").findOne({ email });
  const actual = await scrypt(password, account ? Buffer.from(account.salt, "hex") : dummySalt, 64) as Buffer;
  const matches = timingSafeEqual(actual, account ? Buffer.from(account.hash, "hex") : dummyHash);
  if (!account || !matches || !await db.collection("admin_profiles").findOne({ id: account.id, is_active: true })) {
    throw new CmsError("42501", "The credentials could not be verified for an administrator account.", 401);
  }
  const token = newToken();
  await db.collection<AdminSession>("admin_sessions").insertOne({
    _id: digest(token), admin_id: account.id, expires: new Date(Date.now() + sessionSeconds * 1000),
    ...(account.password_version ? { password_version: account.password_version } : {}),
  });
  return { token, expiresIn: sessionSeconds };
}

export async function revokeSession(db: Db, token: string | undefined) {
  if (tokenSchema.safeParse(token).success && token) await db.collection<AdminSession>("admin_sessions").deleteOne({ _id: digest(token) });
}

export async function changePassword(db: Db, admin: string, value: unknown) {
  const password = passwordSchema.parse(value);
  await db.collection("admin_credentials").updateOne({ id: admin }, {
    $set: { ...await hashPassword(password), updated_at: timestamp(), password_version: newToken() },
  });
  await db.collection("admin_sessions").deleteMany({ admin_id: admin });
}

/**
 * Creates a short-lived, single-use reset secret. Callers must never return the
 * token to a browser response or log it; it is intended only for a configured
 * server-side delivery adapter. The database retains the SHA-256 hash only.
 */
export async function createPasswordRecovery(db: Db, value: unknown) {
  const email = emailSchema.parse(value);
  await countAttempt(db, "password-recovery", email, 4, 15 * 60_000);
  const account = await db.collection("admin_credentials").findOne({ email }, { projection: { id: 1 } });
  const active = account && await db.collection("admin_profiles").findOne({ id: account.id, is_active: true }, { projection: { id: 1 } });
  if (!account || !active) return null;
  const token = newToken();
  const now = new Date();
  await db.collection("password_reset_tokens").updateMany({ admin_id: account.id, consumed_at: null }, { $set: { invalidated_at: now } });
  await db.collection("password_reset_tokens").insertOne({
    id: randomBytes(16).toString("hex"), admin_id: account.id, token_hash: digest(token),
    expires_at: new Date(now.getTime() + recoverySeconds * 1000), created_at: now, consumed_at: null, invalidated_at: null,
  });
  return { adminId: String(account.id), token, expiresIn: recoverySeconds };
}

export async function consumePasswordRecovery(client: MongoClient, db: Db, input: unknown) {
  const parsed = z.object({ token: tokenSchema, password: passwordSchema }).parse(input);
  await writeAtomically(client, db, async session => {
    const used = await db.collection("password_reset_tokens").findOneAndUpdate({
      token_hash: digest(parsed.token), consumed_at: null, invalidated_at: null, expires_at: { $gt: new Date() },
    }, { $set: { consumed_at: new Date() } }, { returnDocument: "before", session });
    if (!used) throw new CmsError("42501", "The recovery link is invalid or has expired.", 400);
    await db.collection("admin_credentials").updateOne({ id: used.admin_id }, {
      $set: { ...await hashPassword(parsed.password), updated_at: timestamp(), password_version: newToken() },
    }, { session });
    await db.collection("admin_sessions").deleteMany({ admin_id: used.admin_id }, { session });
    await db.collection("password_reset_tokens").updateMany({ admin_id: used.admin_id, consumed_at: null }, { $set: { invalidated_at: new Date() } }, { session });
    await auditRecovery(db, used.admin_id, session);
  });
}

async function auditRecovery(db: Db, admin: string, session: import("mongodb").ClientSession) {
  await db.collection("audit_logs").insertOne(record({ actor_id: admin, entity: "admin_credentials", operation: "password_recovery", entity_id: admin }), { session });
}
