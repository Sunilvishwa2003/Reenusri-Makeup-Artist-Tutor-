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
