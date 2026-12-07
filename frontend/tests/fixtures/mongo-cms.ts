import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient, type Db } from "mongodb";
import { createApplication } from "../../../backend/app";
import { createAdministrator, newToken } from "../../../backend/auth";
import { connectDatabase, initializeDatabase } from "../../../backend/database";

export type MongoCmsFixture = { origin: string; key: string; db: Db; client: MongoClient; email: string; password: string; close: () => Promise<void> };

function binary() {
  const value = process.env.MONGO_TEST_BINARY ?? process.env.MONGO_LOCAL_BINARY;
  if (!value) throw new Error("MongoDB E2E prerequisite missing. Set MONGO_TEST_BINARY (or MONGO_LOCAL_BINARY) to local mongod; e.g. $env:MONGO_TEST_BINARY = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe'.");
  return value;
}
async function stop(process: ChildProcess) {
  if (process.exitCode !== null) return;
  const exited = once(process, "exit");
  if (globalThis.process.platform === "win32" && process.pid) { const killer = spawn("taskkill", ["/pid", String(process.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" }); await once(killer, "exit"); }
  else process.kill();
  // taskkill has already targeted only the child process tree. Windows can
  // delay ChildProcess' exit event after taskkill returns, so bound the wait.
  await Promise.race([exited, delay(1_000)]);
}
async function replica() {
  const root = path.resolve(".npm-cache"); await mkdir(root, { recursive: true });
  const directory = await mkdtemp(path.join(root, "e2e-mongo-"));
  const port = 39000 + Math.floor(Math.random() * 1000); const host = `127.0.0.1:${port}`; const name = `e2e${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const process = spawn(binary(), ["--bind_ip", "127.0.0.1", "--port", String(port), "--dbpath", directory, "--replSet", name, "--logpath", path.join(directory, "mongod.log")], { windowsHide: true, stdio: "ignore" });
  await once(process, "spawn"); let initiated = false; let last: unknown;
  for (let attempt = 0; attempt < 75; attempt += 1) {
    const bootstrap = new MongoClient(`mongodb://${host}/?directConnection=true`, { serverSelectionTimeoutMS: 400 });
    try { const admin = bootstrap.db("admin"); if (!initiated) { await admin.command({ replSetInitiate: { _id: name, members: [{ _id: 0, host }] } }); initiated = true; }
      if ((await admin.command({ hello: 1 })).isWritablePrimary) return { uri: `mongodb://${host}/?replicaSet=${name}`, directory, process }; }
    catch (error) { last = error; if (process.exitCode !== null) throw new Error("Isolated mongod exited before becoming primary.", { cause: error }); }
    finally { await bootstrap.close(); } await delay(200);
  }
  await stop(process); await rm(directory, { recursive: true, force: true }); throw new Error("Isolated MongoDB replica set did not become ready.", { cause: last });
}
export async function startMongoCmsFixture(): Promise<MongoCmsFixture> {
  const isolated = await replica(); const database = `reenusri_test_${randomUUID().replaceAll("-", "")}`; const key = newToken(); const email = "e2e-admin@example.test"; const password = newToken();
  const { client, db } = await connectDatabase({ MONGODB_URI: isolated.uri, MONGODB_DATABASE: database, MONGO_STAGE: "local" }); await initializeDatabase(db); await createAdministrator(client, db, { email, password, displayName: "E2E administrator" });
  const server = createApplication(client, db, { key, frontend: "http://127.0.0.1:39999" }).listen(0, "127.0.0.1"); await once(server, "listening"); const address = server.address(); assert.ok(address && typeof address !== "string");
  return { origin: `http://127.0.0.1:${address.port}`, key, db, client, email, password, async close() {
    // Playwright APIRequestContext keeps HTTP connections alive. Close only this
    // fixture's listener sockets before waiting for its graceful server shutdown.
    server.closeAllConnections();
    // Do not let a third-party HTTP client's keep-alive bookkeeping turn a
    // completed assertion run into an unreported hook timeout on Windows.
    await Promise.race([
      new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
      delay(1_000),
    ]);
    await db.dropDatabase(); await client.close(); await stop(isolated.process); await rm(isolated.directory, { recursive: true, force: true, maxRetries: 3 });
  } };
}
export async function signIn(fixture: MongoCmsFixture) { const response = await fetch(fixture.origin + "/cms/auth/sign-in", { method: "POST", headers: { "x-cms-key": fixture.key, "content-type": "application/json" }, body: JSON.stringify({ email: fixture.email, password: fixture.password }) }); assert.equal(response.status, 200); const body = await response.json() as { token?: string }; assert.ok(body.token); return body.token; }
export function headers(fixture: MongoCmsFixture, token?: string) { return { "x-cms-key": fixture.key, ...(token ? { "x-cms-session": token } : {}) }; }

export type VisualCmsFixture = MongoCmsFixture & { siteUrl: string };

async function availablePort() {
  const listener = createServer(); listener.listen(0, "127.0.0.1"); await once(listener, "listening");
  const address = listener.address(); assert.ok(address && typeof address !== "string");
  await new Promise<void>((resolve, reject) => listener.close(error => error ? reject(error) : resolve())); return address.port;
}

export async function startVisualCmsFixture(): Promise<VisualCmsFixture> {
  const fixture = await startMongoCmsFixture(); const port = await availablePort(); const siteUrl = `http://127.0.0.1:${port}`;
  const distDir = path.join(".npm-cache", `next-dev-${port}`);
  let output = "";
  const next = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], {
    windowsHide: true, stdio: "pipe", env: { ...process.env, NODE_ENV: "development", NEXT_DIST_DIR: distDir, CMS_BACKEND: "mongo", DEPLOYMENT_ENV: "local", MONGO_API_ORIGIN: fixture.origin,
      MONGO_API_KEY: fixture.key, MONGO_FRONTEND_ORIGIN: siteUrl, MONGO_PRODUCTION_API_ORIGIN: "", NEXT_TELEMETRY_DISABLED: "1" },
  });
  next.stdout?.on("data", value => { output += String(value); }); next.stderr?.on("data", value => { output += String(value); });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { ready = (await fetch(siteUrl + "/api/health", { signal: AbortSignal.timeout(1_000) })).ok; } catch { /* Server still starting. */ }
    if (ready || next.exitCode !== null) break; await delay(300);
  }
  if (!ready) { await stop(next); await fixture.close(); await rm(path.resolve(distDir), { recursive: true, force: true, maxRetries: 3 }); throw new Error(`Visual Next.js fixture did not become ready. ${output.slice(-2_000)}`); }
  return { ...fixture, siteUrl, async close() { await stop(next); await fixture.close(); await rm(path.resolve(distDir), { recursive: true, force: true, maxRetries: 3 }); } };
}

/** Starts the already-built Next.js application rather than the development server. */
export async function startProductionCmsFixture(): Promise<VisualCmsFixture> {
  const fixture = await startMongoCmsFixture(); const port = await availablePort(); const siteUrl = `http://127.0.0.1:${port}`;
  let output = "";
  const next = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    windowsHide: true, stdio: "pipe", env: { ...process.env, NODE_ENV: "production", CMS_BACKEND: "mongo", DEPLOYMENT_ENV: "local", VERCEL_ENV: "development", VERCEL_TARGET_ENV: "development", MONGO_API_ORIGIN: fixture.origin,
      MONGO_API_KEY: fixture.key, MONGO_FRONTEND_ORIGIN: siteUrl, MONGO_PRODUCTION_API_ORIGIN: "", NEXT_TELEMETRY_DISABLED: "1" },
  });
  next.stdout?.on("data", value => { output += String(value); }); next.stderr?.on("data", value => { output += String(value); });
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { ready = (await fetch(siteUrl + "/api/health", { signal: AbortSignal.timeout(1_000) })).ok; } catch { /* Server still starting. */ }
    if (ready || next.exitCode !== null) break; await delay(300);
  }
  if (!ready) { await stop(next); await fixture.close(); throw new Error(`Production Next.js fixture did not become ready. ${output.slice(-2_000)}`); }
  return { ...fixture, siteUrl, async close() { await stop(next); await fixture.close(); } };
}
