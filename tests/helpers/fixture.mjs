import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { cp, readFile, mkdir, mkdtemp, rm, symlink, unlink, rmdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createTestDatabase } from "./database.mjs";

export async function startFixture({ production = true, seed, snapshot } = {}) {
  const basePort = Number(process.env.QA_PORT || 3230);
  if (!Number.isInteger(basePort) || basePort < 1024 || basePort > 65534) throw new Error("Invalid QA_PORT");
  const backend = "http://127.0.0.1:" + (basePort + 1);
  const app = "http://127.0.0.1:" + basePort;
  const adminId = "00000000-0000-4000-8000-000000006001";
  const adminEmail = "cms-qa@example.invalid";
  const adminPassword = randomBytes(24).toString("base64url");
  const claims = { iss: backend + "/auth/v1", sub: adminId, aud: "authenticated", role: "authenticated", email: adminEmail,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 };
  const segment = item => Buffer.from(JSON.stringify(item)).toString("base64url");
  const jwt = segment({ alg: "HS256", typ: "JWT" }) + "." + segment(claims);
  const token = jwt + "." + createHmac("sha256", randomBytes(32)).update(jwt).digest("base64url");
  const user = { id: adminId, aud: "authenticated", role: "authenticated", email: adminEmail, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const session = { access_token: token, refresh_token: randomBytes(32).toString("base64url"), expires_in: 3600, token_type: "bearer", user };
  const key = "sb_publishable_local_test";
  const workerKey="sb_secret_local_test";
  const cronSecret=randomBytes(32).toString("hex");
  const resendKey=randomBytes(32);
  const metaSecret=randomBytes(32).toString("hex");
  const verifyToken=randomBytes(16).toString("hex");
  const workspace = process.cwd();
  const cache = resolve(".npm-cache/test-fixtures");
  await mkdir(cache, { recursive: true });
  const fixture = await mkdtemp(join(cache, "app-"));
  const db = await createTestDatabase();
  let processHandle;
  let logs = "";

  await db.query("insert into auth.users(id,email) values ($1,$2)", [adminId,adminEmail]);
  await db.query("insert into admin_profiles(id,display_name) values ($1,'QA Editor')", [adminId]);
  await db.exec("insert into bookings(customer_name) values ('QA Booking'); insert into enquiries(customer_name) values ('QA Enquiry');");

  const tables = new Set((await db.query("select tablename from pg_tables where schemaname = 'public'")).rows.map(row => row.tablename));
  const rpc = new Set(["cms_save", "cms_transition", "portfolio_items", "public_course_batches", "submit_course_enquiry", "cms_update_course_enquiry", "cms_save_course_syllabus"]);
  for(const method of ["cms_begin_media_upload","cms_claim_media_upload","cms_finish_media_upload","cms_cancel_media_upload","cms_mark_media_upload_clean"]) rpc.add(method);
  const bookingCalls = ["submit_booking_request","submit_customer_enquiry","cms_create_booking","cms_convert_enquiry","cms_update_booking","cms_booking_settings","cms_save_artist_availability","cms_booking_list","cms_booking_calendar"];
  for(const method of bookingCalls) rpc.add(method);
  const notificationCalls=["submit_notification_intake","cms_notification_read","cms_notification_settings","cms_notification_template","notification_claim","notification_prepare","notification_finish","notification_webhook","notification_prune"];
  for(const method of notificationCalls) rpc.add(method);
  const failure = { booking: false, enquiry: false, courses: false, portfolio: false, output: false, slowUpload: false, siteSettings: false };
  const signedUploads = new Map();
  const stored = new Map();
  const ident = name => {
    if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("Invalid fixture identifier");
    return '"' + name + '"';
  };
  function send(res, value, status = 200) {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(status === 204 ? undefined : JSON.stringify(value));
  }
  async function readBody(req) {
    const parts = [];
    for await (const part of req) parts.push(part);
    return Buffer.concat(parts);
  }
  const sessionSql = allowed => allowed === "worker" ? "set local role service_role;" : allowed ? "set local role authenticated; select set_config('request.jwt.claim.sub','" + adminId + "', true);" : "set local role anon;";
  function queryAs(allowed, fn) {
    return db.transaction(async transaction => {
      await transaction.exec(sessionSql(allowed));
      return fn(transaction);
    });
  }
  function predicate(column, raw, args) {
    let [operator, ...parts] = raw.split(".");
    const type = parts.join(".");
    if (operator === "is" && type === "null") return ident(column) + " is null";
    if (operator === "not" && type === "is.null") return ident(column) + " is not null";
    if (operator === "in") {
      args.push(type.slice(1, -1).split(",").map(value => value.replace(/^"|"$/g, "")));
      return ident(column) + " = any($" + args.length + ")";
    }
    const ops = { eq: "=", neq: "<>", like: "like", ilike: "ilike", lte: "<=" };
    if (!ops[operator]) throw new Error("Unsupported filter " + operator);
    args.push(type);
    return ident(column) + " " + ops[operator] + " $" + args.length;
  }

  const requests = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, backend);
    const allowed = req.headers.authorization === "Bearer "+workerKey ? "worker" : req.headers.authorization === "Bearer " + token;
    const path = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    res.setHeader("Access-Control-Allow-Origin", app);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Headers", "content-type,cache-control,range");
      res.setHeader("Access-Control-Allow-Methods", "GET,PUT,OPTIONS");
      return send(res, null, 204);
    }
    try {
      if (path[0] === "auth") {
        if (path[2] === "user") return allowed ? send(res, user) : send(res, { msg: "Unauthenticated", error_code: "bad_jwt" }, 401);
        if (path[2] === "logout") return send(res, null, 204);
        if (path[2] === "recover") return send(res, {});
        if (path[2] === "token") {
          const input = JSON.parse(await readBody(req));
          if ((input.email === adminEmail && input.password === adminPassword) || input.refresh_token === session.refresh_token) return send(res, session);
          return send(res, { msg: "Invalid credentials", error_code: "invalid_credentials" }, 400);
        }
      }
      if (path[0] === "storage") {
        const [, , object, variant, bucket, ...parts] = path;
        if (object !== "object") return send(res, {}, 404);
        const scoped = async (bucketId, name) => (await queryAs(allowed, tx =>
          tx.query("select metadata from storage.objects where bucket_id=$1 and name=$2", [bucketId, name]))).rows[0];
        const write = async (bucketId, name, type, bytes, auth) => {
          await queryAs(auth, tx => tx.query("insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)", [bucketId, name, { mimetype: type, size: bytes.length }]));
          stored.set(bucketId + "/" + name, { type, bytes });
        };
        const stream = (file) => {
          if (!file) return send(res, {}, 404);
          res.setHeader("Content-Type", file.type);
          res.setHeader("Accept-Ranges", "bytes");
          const match = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
          if (!match) return res.end(file.bytes);
          const start = Number(match[1]);
          const end = match[2] ? Math.min(Number(match[2]), file.bytes.length - 1) : file.bytes.length - 1;
          res.statusCode = 206;
          res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + file.bytes.length);
          return res.end(file.bytes.subarray(start, end + 1));
        };
        if (variant === "upload" && bucket === "sign") {
          const [bucketId, ...tail] = parts;
          const name = tail.join("/");
          if (req.method === "POST") {
            const { rows } = await queryAs(allowed, tx => tx.query("select id from media_uploads where source_path=$1 and state='queued'", [name])).catch(() => ({ rows: [] }));
            if (!rows.length) return send(res, { message: "Denied" }, 403);
            const token = randomBytes(12).toString("hex");
            const fullPath = "/object/upload/sign/" + bucketId + "/" + name;
            signedUploads.set(token, fullPath);
            return send(res, { url: fullPath + "?token=" + token });
          }
          if (req.method === "PUT") {
            const token = url.searchParams.get("token");
            if (signedUploads.get(token) !== url.pathname.replace("/storage/v1", "")) return send(res, {}, 403);
            const bytes = await readBody(req);
            if (failure.slowUpload) await delay(1200);
            await write(bucketId, name, req.headers["content-type"], bytes, true);
            return send(res, { Key: bucketId + "/" + name });
          }
        }
        if (req.method === "POST" && variant === "sign") {
          const name = parts.join("/");
          if (!await scoped(bucket, name)) return send(res, {}, 404);
          return send(res, { signedURL: "/object/sign/" + bucket + "/" + name + "?token=fixture" });
        }
        if (req.method === "GET" && variant === "sign") {
          if (url.searchParams.get("token") !== "fixture") return send(res, {}, 403);
          return stream(stored.get(bucket + "/" + parts.join("/")));
        }
        if (req.method === "GET" && variant === "info") {
          const object = await scoped(bucket, parts.join("/"));
          return object ? send(res, { size: object.metadata.size, content_type: object.metadata.mimetype }) : send(res, {}, 404);
        }
        if (req.method === "GET" && (variant === "cms-media-incoming" || variant === "authenticated")) {
          const [bucketId, name] = variant === "authenticated" ? [bucket, parts.join("/")] : [variant, [bucket, ...parts].join("/")];
          if (!await scoped(bucketId, name)) return send(res, {}, 404);
          return stream(stored.get(bucketId + "/" + name));
        }
        if (req.method === "POST" && variant === "cms-media") {
          if (failure.output) { failure.output = false; return send(res, { message: "Fixture output failure" }, 503); }
          const name = [bucket, ...parts].join("/");
          const form = await new Request(backend, { method: "POST", headers: { "content-type": req.headers["content-type"] }, body: await readBody(req) }).formData();
          const file = [...form.values()].find(value => value instanceof File);
          if (!file) return send(res, {}, 400);
          await write(variant, name, file.type, Buffer.from(await file.arrayBuffer()), allowed);
          return send(res, { Key: variant + "/" + name, Id: name });
        }
        if (req.method === "DELETE" && ["cms-media", "cms-media-incoming"].includes(variant)) {
          const input = JSON.parse(await readBody(req));
          for (const name of input.prefixes ?? []) {
            const result = await queryAs(allowed, tx => tx.query("delete from storage.objects where bucket_id=$1 and name=$2 returning name", [variant, name]));
            if (result.rows.length) stored.delete(variant + "/" + name);
          }
          return send(res, []);
        }
      }
      if (path[0] !== "rest" || path[1] !== "v1") return send(res, {}, 404);
      requests.push({ table: path[2], query: url.search });
      if (path[2] === "rpc" && rpc.has(path[3])) {
        const input = JSON.parse(await readBody(req));
        const entries = Object.entries(input);
        const args = entries.map(([k], index) => ident(k) + " => $" + (index + 1)).join(", ");
        const call = "public." + ident(path[3]) + "(" + args + ")";
        if (path[3] === "portfolio_items" && failure.portfolio) { failure.portfolio = false; return send(res, { message: "Fixture DB unavailable" }, 503); }
        if ((path[3] === "submit_course_enquiry" || (path[3] === "submit_notification_intake" && input.p_kind === "course")) && failure.enquiry) return send(res, { message: "Fixture persistence unavailable" }, 503);
        if ((path[3] === "submit_booking_request" || (path[3] === "submit_notification_intake" && input.p_kind === "booking")) && failure.booking) return send(res,{message:"Fixture temporarily unavailable"},503);
        const statement = ["portfolio_items", "public_course_batches","notification_claim"].includes(path[3])
          ? "select coalesce(jsonb_agg(to_jsonb(item)), '[]'::jsonb) as value from " + call + " item"
          : "select " + call + " as value";
        const data = await queryAs(allowed, tx => tx.query(statement, entries.map(([, value]) => value)));
        return ["cms_save", "portfolio_items", "public_course_batches", "submit_course_enquiry", "cms_save_course_syllabus", "cms_claim_media_upload", "cms_cancel_media_upload", ...bookingCalls.filter(name=>!["cms_update_booking","cms_booking_settings"].includes(name)), "submit_notification_intake","notification_claim","notification_prepare","notification_finish"].includes(path[3])
          ? send(res, data.rows[0].value) : send(res, null, 204);
      }
      const table = path[2];
      if (table === "site_settings" && failure.siteSettings) return send(res, { message: "Fixture database unavailable" }, 503);
      if (!tables.has(table)) return send(res, {}, 404);
      if (table === "courses" && failure.courses && url.searchParams.has("offset")) return send(res, { message: "Fixture listing unavailable" }, 503);
      const select = url.searchParams.get("select") ?? "*";
      const args = [];
      const filters = [];
      for (const [name, condition] of url.searchParams) {
        if (!["select", "order", "limit", "offset"].includes(name)) filters.push(predicate(name, condition, args));
      }
      const where = filters.length ? " where " + filters.join(" and ") : "";
      const order = url.searchParams.get("order")?.split(",").map(field => {
        const [name, direction] = field.split(".");
        return ident(name) + (direction === "desc" ? " desc" : " asc");
      }).join(",");
      const count = req.method === "HEAD" || (req.headers.prefer ?? "").includes("count=exact");
      const first = Number(url.searchParams.get("offset") || 0);
      const limit = Math.min(Number(url.searchParams.get("limit")) || 1000, 1000);
      const result = await queryAs(allowed, async tx => {
        const rows = await tx.query("select coalesce(jsonb_agg(to_jsonb(row)), '[]'::jsonb) data from (select " + (select === "*" ? select : select.split(",").map(ident).join(","))
          + " from public." + ident(table) + where + (order ? " order by " + order : "") + " limit " + limit + " offset " + first + ") row", args);
        const total = count ? (await tx.query("select count(*)::int as n from public." + ident(table) + where, args)).rows[0].n : null;
        return { rows: rows.rows[0].data, total };
      });
      if (count) res.setHeader("Content-Range", result.rows.length ? first + "-" + (first + result.rows.length - 1) + "/" + result.total : "*/" + result.total);
      if (req.method === "HEAD") return res.end();
      return send(res, result.rows);
    } catch (error) {
      if (!["23505", "23514", "23503", "23001", "40001", "42501","23P01","22023","P0429"].includes(error.code)) console.error("Fixture", req.method, url.pathname, error.message);
      if (!res.headersSent) send(res, { message: error.message, code: error.code ?? "fixture", details: null, hint: null }, 400);
      else res.end();
    }
  });

  async function close() {
    if (processHandle && processHandle.exitCode === null && processHandle.signalCode === null) {
      const exited = new Promise(ok => processHandle.once("exit", ok));
      processHandle.kill();
      await exited;
    }
    server.closeAllConnections();
    await new Promise(ok => server.close(ok));
    await db.close();
    const junction = join(fixture, "node_modules");
    try {
      await unlink(junction);
    } catch (error) {
      if (error.code === "EPERM") await rmdir(junction);
      else if (error.code !== "ENOENT") throw error;
    }
    await rm(fixture, { recursive: true, force: true, maxRetries: 4 });
  }

  try {
    await new Promise((ok, fail) => { server.on("error", fail); server.listen(basePort + 1, "127.0.0.1", ok); });
    for (const name of ["src", "public", "package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs"]) {
      await cp(join(snapshot ?? workspace, name), join(fixture, name), { recursive: true });
    }
    await symlink(join(workspace, "node_modules"), join(fixture, "node_modules"), "junction");
    const next = join(workspace, "node_modules", "next", "dist", "bin", "next");
    const localConfig = join(fixture, "next.config.ts");
    await writeFile(localConfig, (await readFile(localConfig, "utf8")).replace(
      "const config: NextConfig = {", "const config: NextConfig = { turbopack: { root: " + JSON.stringify(workspace) + " },",
    ));
    const systemEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
      ["path", "systemroot", "windir", "comspec", "pathext", "temp", "tmp", "home", "userprofile", "localappdata", "appdata"].includes(name.toLowerCase())));
    const env = { ...systemEnv, NEXT_PUBLIC_SUPABASE_URL: backend, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
      SITE_PRIVACY_POLICY_TEXT: "Synthetic QA policy text.\n\nSecond QA paragraph.",
      SITE_URL: "https://qa.example.invalid", NEXT_TELEMETRY_DISABLED: "1", SUPABASE_SERVICE_ROLE_KEY:workerKey,
      CRON_SECRET:cronSecret,NOTIFICATIONS_MODE:"mock",NOTIFICATION_TEST_EMAIL:"notification-fixture@example.invalid",
      RESEND_API_KEY:"",WHATSAPP_ACCESS_TOKEN:"",RESEND_WEBHOOK_SECRET:"whsec_"+resendKey.toString("base64"),
      WHATSAPP_APP_SECRET:metaSecret,WHATSAPP_WEBHOOK_VERIFY_TOKEN:verifyToken,WHATSAPP_BUSINESS_ACCOUNT_ID:"10001",WHATSAPP_PHONE_NUMBER_ID:"10002" };
    await seed?.({ db, stored, adminId });
    const options = { cwd: fixture, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true };
    if (production) {
      processHandle = spawn(process.execPath, [next, "build"], options);
      processHandle.stdout.on("data", data => { logs += data; });
      processHandle.stderr.on("data", data => { logs += data; });
      const build = await new Promise(ok => processHandle.on("exit", ok));
      assert.equal(build, 0, "Configured production build passed");
    }
    processHandle = spawn(process.execPath, [next, production ? "start" : "dev", "-p", String(basePort), "-H", "127.0.0.1"], options);
    processHandle.stdout.on("data", data => { logs += data; });
    processHandle.stderr.on("data", data => { logs += data; });
    let ready = false;
    for (let attempt = 0; attempt < 120; attempt++) {
      try {
        ready = (await fetch(app + "/admin/login", { signal: AbortSignal.timeout(1500) })).ok;
      } catch { /* Wait for the Next.js listener to finish starting. */ }
      if (ready) break;
      if (processHandle.exitCode !== null) break;
      await delay(300);
    }
    assert.ok(ready, "Fixture app ready");
    return { app, db, failure, requests, close, adminId, adminEmail, adminPassword, cronSecret, resendKey, metaSecret, verifyToken };
  } catch (error) {
    await close();
    throw new Error(logs.slice(-5000), { cause: error });
  }
}
