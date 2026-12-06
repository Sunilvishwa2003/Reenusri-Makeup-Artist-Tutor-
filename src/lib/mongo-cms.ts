import { cookies, headers } from "next/headers";
import { deploymentStage, mongoApiConfig, readOrigin } from "@/lib/deployment-env";
import type { Database, Rows } from "@/types/database";
import { adminCookieSecure, classifyMongoSignInResponse } from "@/lib/mongo-signin-result";

const cookieName = "reenusri-admin";

export type CmsError = { code: string; message: string; status?: number };
export type CmsResult<T> = { data: T; error: CmsError | null; count?: number | null; status: number };
export type CmsMaybeResult<T> = { data: T | null; error: CmsError | null; count?: number | null; status: number };
export type MongoSignInResult = "signed-in" | "invalid" | "unavailable" | "misconfigured" | "rate-limited" | "backend-error" | "insecure";
type QueryOptions = { count?: "exact"; head?: boolean };
type OrderOptions = { ascending?: boolean };
type StorageError = CmsError | null;

function unavailable(): CmsError {
  return { code: "58000", message: "The backend is temporarily unavailable.", status: 503 };
}

async function responseError(response: Response): Promise<CmsError> {
  const fallback = { code: "58000", message: "The backend is temporarily unavailable.", status: response.status };
  try {
    const value = await response.json() as Partial<CmsError>;
    return { code: typeof value.code === "string" ? value.code : fallback.code,
      message: typeof value.message === "string" ? value.message : fallback.message, status: response.status };
  } catch { return fallback; }
}

function contentRangeTotal(value: string | null) {
  const match = /\/(\d+)$/.exec(value ?? "");
  return match ? Number(match[1]) : null;
}

export type MongoMediaStatus = {
  provider: "gridfs" | "cloudinary";
  uploadsAvailable: boolean;
  message: string;
  cloudinary: "configured_not_verified" | "not_configured";
};

export async function mongoSignInConnection() {
  const request = await headers();
  const https = request.get("x-forwarded-proto") === "https";
  const local = deploymentStage() === "local";
  const loopback = Boolean(readOrigin("http://" + (request.get("host") ?? ""), true));
  const secure = adminCookieSecure(https, loopback);
  const allowed = https || loopback;
  const requestPort = URL.parse("http://" + (request.get("host") ?? ""))?.port;
  const signInOrigin = local
    ? readOrigin(`http://127.0.0.1${requestPort ? `:${requestPort}` : ""}`, true)
    : readOrigin(process.env.SITE_URL);
  return { allowed, local, secure, signInHref: signInOrigin ? signInOrigin + "/admin/login" : null };
}

async function requestApi(config: { url: string; key: string } | null, path: string, init?: RequestInit, session?: string) {
  if (!config) return null;
  const url = new URL(path, config.url);
  if (url.origin !== config.url) throw new Error("Invalid Express endpoint.");
  const headers = new Headers(init?.headers);
  headers.set("x-cms-key", config.key);
  if (session) headers.set("x-cms-session", session);
  try {
    const publicRead = !session && (!init?.method || init.method === "GET") && path.startsWith("/rest/v1/");
    return await fetch(url, { ...init, headers, redirect: "error",
      ...(publicRead ? { next: { revalidate: 60, tags: ["cms-public"] } } : { cache: "no-store" }),
    });
  } catch {
    return null;
  }
}

export async function mongoApiFetch(path: string, init?: RequestInit, session?: string) {
  return requestApi(mongoApiConfig(), path, init, session);
}

export async function mongoMediaStatus(): Promise<MongoMediaStatus | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const response = await mongoApiFetch("/cms/media/status", undefined, token);
  if (!response?.ok) return null;
  const status: unknown = await response.json();
  if (!status || typeof status !== "object" || !("provider" in status) || !("uploadsAvailable" in status) || !("message" in status) || !("cloudinary" in status)) return null;
  if ((status.provider !== "gridfs" && status.provider !== "cloudinary") || typeof status.uploadsAvailable !== "boolean" || typeof status.message !== "string"
    || (status.cloudinary !== "configured_not_verified" && status.cloudinary !== "not_configured")) return null;
  return { provider: status.provider, uploadsAvailable: status.uploadsAvailable, message: status.message, cloudinary: status.cloudinary };
}

class CmsQuery<T extends object> implements PromiseLike<CmsResult<T[]>> {
  private readonly search = new URLSearchParams();
  private count = false;
  private head = false;
  private signal: AbortSignal | undefined;

  constructor(private readonly client: MongoCmsClient, private readonly table: string) {}

  select(columns = "*", options?: QueryOptions) {
    this.search.set("select", columns);
    this.count = options?.count === "exact";
    this.head = options?.head === true;
    return this;
  }

  filter(column: string, operator: string, value: unknown) {
    this.search.append(column, `${operator}.${String(value)}`);
    return this;
  }

  eq(column: string, value: unknown) { return this.filter(column, "eq", value); }
  neq(column: string, value: unknown) { return this.filter(column, "neq", value); }
  gt(column: string, value: unknown) { return this.filter(column, "gt", value); }
  gte(column: string, value: unknown) { return this.filter(column, "gte", value); }
  lt(column: string, value: unknown) { return this.filter(column, "lt", value); }
  lte(column: string, value: unknown) { return this.filter(column, "lte", value); }
  like(column: string, value: string) { return this.filter(column, "like", value); }
  ilike(column: string, value: string) { return this.filter(column, "ilike", value); }
  is(column: string, value: unknown) { return this.filter(column, "is", value === null ? "null" : value); }
  not(column: string, operator: string, value: unknown) { return this.filter(column, "not", `${operator}.${String(value)}`); }
  in(column: string, values: readonly unknown[]) {
    return this.filter(column, "in", `(${values.map(value => String(value).replaceAll('"', "")).join(",")})`);
  }

  order(column: string, options?: OrderOptions) {
    const current = this.search.get("order");
    const direction = options?.ascending === false ? "desc" : "asc";
    this.search.set("order", current ? `${current},${column}.${direction}` : `${column}.${direction}`);
    return this;
  }

  limit(value: number) { this.search.set("limit", String(value)); return this; }
  range(from: number, to: number) {
    this.search.set("offset", String(Math.max(0, from)));
    this.search.set("limit", String(Math.max(1, to - from + 1)));
    return this;
  }
  abortSignal(signal: AbortSignal) { this.signal = signal; return this; }

  async execute(): Promise<CmsResult<T[]>> {
    const query = this.search.toString();
    const response = await this.client.request(`/rest/v1/${this.table}${query ? `?${query}` : ""}`, {
      method: this.head ? "HEAD" : "GET", signal: this.signal,
      headers: this.count ? { Prefer: "count=exact" } : undefined,
    });
    if (!response) return { data: [] as T[], error: unavailable(), count: null, status: 503 };
    if (!response.ok) return { data: [] as T[], error: await responseError(response), count: null, status: response.status };
    const count = this.count ? contentRangeTotal(response.headers.get("content-range")) : null;
    if (this.head) return { data: [], error: null, count, status: response.status };
    try { return { data: await response.json() as T[], error: null, count, status: response.status }; }
    catch { return { data: [] as T[], error: unavailable(), count: null, status: 503 }; }
  }

  then<TResult1 = CmsResult<T[]>, TResult2 = never>(
    onfulfilled?: ((value: CmsResult<T[]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) { return this.execute().then(onfulfilled, onrejected); }

  async maybeSingle(): Promise<CmsMaybeResult<T>> {
    const result = await this.limit(2).execute();
    if (result.error) return { data: null, error: result.error, count: result.count, status: result.status };
    if (!result.data?.length) return { data: null, error: null, count: result.count, status: result.status };
    if (result.data.length > 1) return { data: null, error: { code: "PGRST116", message: "Multiple records were returned.", status: 406 }, count: result.count, status: 406 };
    return { data: result.data[0], error: null, count: result.count, status: result.status };
  }

  async single(): Promise<CmsMaybeResult<T>> {
    const result = await this.maybeSingle();
    return result.data || result.error ? result : { data: null, error: { code: "PGRST116", message: "No record was returned.", status: 406 }, count: result.count, status: 406 };
  }
}

class CmsStorageBucket {
  constructor(private readonly client: MongoCmsClient, private readonly bucket: string) {}

  private endpoint(kind: string, path: string) {
    const parts = path.split("/");
    if (parts.length !== 2) return null;
    return `/storage/v1/object/${kind}/${this.bucket}/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}`;
  }

  async createSignedUploadUrl(path: string, options?: { upsert?: boolean }) {
    void options;
    const endpoint = this.endpoint("upload/sign", path);
    const response = endpoint && await this.client.request(endpoint, { method: "POST" });
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    try {
      const body = await response.json() as { url?: string };
      const url = body.url ? this.client.absolute(body.url) : null;
      return url ? { data: { signedUrl: url }, error: null } : { data: null, error: unavailable() };
    } catch { return { data: null, error: unavailable() }; }
  }

  async createSignedUrl(path: string, expiresInSeconds: number) {
    void expiresInSeconds;
    const endpoint = this.endpoint("sign", path);
    const response = endpoint && await this.client.request(endpoint, { method: "POST" });
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    try {
      const body = await response.json() as { signedURL?: string };
      const url = body.signedURL ? this.client.absolute(body.signedURL) : null;
      return url ? { data: { signedUrl: url }, error: null } : { data: null, error: unavailable() };
    } catch { return { data: null, error: unavailable() }; }
  }

  async info(path: string) {
    const endpoint = this.endpoint("info", path);
    const response = endpoint && await this.client.request(endpoint);
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    try {
      const body = await response.json() as { size?: number; content_type?: string };
      return { data: { size: body.size, contentType: body.content_type }, error: null };
    } catch { return { data: null, error: unavailable() }; }
  }

  async download(path: string) {
    const endpoint = this.endpoint("authenticated", path);
    const response = endpoint && await this.client.request(endpoint);
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    return { data: await response.blob(), error: null };
  }

  async upload(path: string, file: File, options: { contentType: string; upsert?: boolean; cacheControl?: string }) {
    void options;
    const endpoint = this.endpoint("", path)?.replace("/object//", "/object/");
    if (!endpoint) return { data: null, error: unavailable() };
    const form = new FormData();
    form.set("file", file, file.name || "upload");
    const response = await this.client.request(endpoint, { method: "POST", body: form });
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    return { data: { path }, error: null };
  }

  async remove(paths: readonly string[]) {
    const response = await this.client.request(`/storage/v1/object/${this.bucket}`, {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: paths }),
    });
    if (!response) return { data: null, error: unavailable() };
    if (!response.ok) return { data: null, error: await responseError(response) };
    return { data: [], error: null as StorageError };
  }
}

export class MongoCmsClient {
  constructor(private readonly session?: string, private readonly connection = mongoApiConfig()) {}

  request(path: string, init?: RequestInit) { return requestApi(this.connection, path, init, this.session); }

  absolute(path: string) {
    const endpoint = path.startsWith("/object/") ? `/storage/v1${path}` : path;
    return this.connection ? new URL(endpoint, this.connection.url).href : "";
  }

  from<K extends keyof Rows>(table: K): CmsQuery<Rows[K]>;
  from(table: string): CmsQuery<Record<string, unknown>>;
  from(table: string) { return new CmsQuery<Record<string, unknown>>(this, table); }

  async rpc<K extends string>(name: K, values: Record<string, unknown>): Promise<CmsResult<K extends keyof Database["public"]["Functions"] ? Database["public"]["Functions"][K]["Returns"] : unknown>> {
    const response = await this.request(`/rest/v1/rpc/${encodeURIComponent(name)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values),
    });
    if (!response) return { data: null as never, error: unavailable(), status: 503 };
    if (!response.ok) return { data: null as never, error: await responseError(response), status: response.status };
    try { return { data: await response.json() as never, error: null, status: response.status }; }
    catch { return { data: null as never, error: unavailable(), status: 503 }; }
  }

  storage = { from: (bucket: string) => new CmsStorageBucket(this, bucket) };
}

export function mongoCmsClient(session?: string): MongoCmsClient | null {
  return mongoApiConfig() ? new MongoCmsClient(session) : null;
}

export async function mongoAdministrator() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const response = await mongoApiFetch("/cms/auth/session", undefined, token);
  if (!response?.ok) return null;
  const user = await response.json() as { id: string; email: string };
  const db = mongoCmsClient(token);
  if (!db) return null;
  const { data: profile } = await db.from("admin_profiles").select("*").eq("id", user.id).eq("is_active", true).maybeSingle();
  return profile ? { db, profile, user } : null;
}

export async function mongoSignIn(credentials: { email: string; password: string }): Promise<MongoSignInResult> {
  const connection = await mongoSignInConnection();
  if (!connection.allowed) return "insecure";
  if (!mongoApiConfig()) {
    console.error("[cms-auth] sign-in configuration unavailable", { stage: deploymentStage() ?? "invalid" });
    return "misconfigured";
  }
  const response = await mongoApiFetch("/cms/auth/sign-in", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials),
  });
  if (!response?.ok) {
    const result = await classifyMongoSignInResponse(response);
    console.warn("[cms-auth] sign-in request rejected", { outcome: result, status: response?.status ?? 0, stage: deploymentStage() ?? "invalid" });
    return result;
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!payload || typeof payload !== "object" || !("token" in payload) || typeof payload.token !== "string"
    || !("expiresIn" in payload) || typeof payload.expiresIn !== "number" || !Number.isFinite(payload.expiresIn) || payload.expiresIn <= 0) {
    console.error("[cms-auth] sign-in response invalid", { status: response.status, stage: deploymentStage() ?? "invalid" });
    return "backend-error";
  }
  const { token, expiresIn } = payload;
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: "lax", secure: connection.secure, path: "/", maxAge: expiresIn,
  });
  return "signed-in";
}

export async function mongoSignOut() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await mongoApiFetch("/cms/auth/sign-out", { method: "POST" }, token);
  jar.delete(cookieName);
}

export async function mongoUpdatePassword(password: string) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return false;
  const result = await mongoApiFetch("/cms/auth/password", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
  }, token);
  if (!result?.ok) return false;
  (await cookies()).delete(cookieName);
  return true;
}

export async function mongoRequestPasswordRecovery(email: string) {
  const response = await mongoApiFetch("/cms/auth/recovery/request", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
  });
  return response?.ok === true;
}

export async function mongoConsumePasswordRecovery(token: string, password: string) {
  const response = await mongoApiFetch("/cms/auth/recovery/consume", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }),
  });
  return response?.ok === true;
}
