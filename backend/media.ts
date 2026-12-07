import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { Router, raw, type Request, type Response } from "express";
import { GridFSBucket, type Db, type ClientSession } from "mongodb";
import { z } from "zod";
import sharp from "sharp";
import { defaultMediaLimits, mediaExtensions, readMediaBudget } from "@reenusri/shared/lib/cms/media-policy";
import { cloudinaryPrivateDownloadUrl, deleteCloudinaryAsset, getCloudinaryAsset, signedCloudinaryUpload, verifyCloudinaryAsset } from "./cloudinary";
import type { MediaPolicy } from "./media-config";
import { CmsError, record, timestamp } from "./database";
import { digest, identify, identifySession, newToken, secretMatches, tokenSchema } from "./auth";
import { mediaIsPublic, mediaPathPattern } from "./queries";

const tempBucket = "cms-media-incoming";
const outputBucket = "cms-media";
const maxBytes = 50 * 1024 * 1024;
const invalid = () => new CmsError("23503", "The requested media is unavailable.", 404);

function mediaStore(db: Db) { return new GridFSBucket(db, { bucketName: "cms_files" }); }
function filepath(bucket: string, path: string) { return bucket + "/" + path; }
function future(milliseconds: number) { return new Date(Date.now() + milliseconds).toISOString(); }
const uploadJob = z.object({ p_id: z.uuid(), p_claim: z.uuid().optional() });

async function store(db: Db, path: string, buffer: Buffer, type: string) {
  if (!buffer.length || buffer.length > maxBytes) throw new CmsError("22023", "Unsupported media size.", 413);
  const target = mediaStore(db).openUploadStream(path, { metadata: { contentType: type } });
  await pipeline(Readable.from([buffer]), target);
}

export async function beginMedia(db: Db, session: ClientSession, actor: string, input: unknown, policy: MediaPolicy) {
  const args = z.object({ p_id: z.uuid(), p_title: z.string().trim().min(1).max(160), p_alt: z.string().max(240), p_mime: z.string(),
    p_size: z.number().int().positive(), p_gallery: z.boolean() }).parse(input);
  if (args.p_size > readMediaBudget(args.p_mime, defaultMediaLimits)) throw new CmsError("22023", "Unsupported media.");
  const ext = mediaExtensions[args.p_mime as keyof typeof mediaExtensions];
  const image = args.p_mime.startsWith("image/");
  const prefix = actor + "/" + args.p_id + ".";
  if (!policy.uploadsAvailable) throw new CmsError("55000", policy.message, 503);
  const signed = policy.provider === "cloudinary" ? signedCloudinaryUpload({ actor, id: args.p_id, mime: args.p_mime }) : null;
  if (policy.provider === "cloudinary" && !signed) throw new CmsError("58000", "Cloudinary storage is unavailable.", 503);
  await db.collection("media_uploads").insertOne(record({
    id: args.p_id, owner_id: actor, state: "queued", source_path: prefix + ext, output_path: prefix + (signed ? ext : image ? "webp" : ext),
    preview_path: !signed && image && args.p_gallery ? actor + "/" + randomUUID() + ".webp" : null,
    mime_type: args.p_mime, size_bytes: args.p_size, title: args.p_title, alt_text: args.p_alt,
    make_gallery_draft: args.p_gallery, expires_at: future(7_800_000), cleaned_at: null,
    provider: signed ? "cloudinary" : "gridfs", cloudinary_public_id: signed?.publicId ?? null, cloudinary_resource_type: signed?.resourceType ?? null,
  }), { session });
  return signed;
}

export async function mediaJobAction(db: Db, session: ClientSession, actor: string, input: unknown, action: "claim" | "cancel" | "clean") {
  const { p_id, p_claim } = uploadJob.parse(input);
  const jobs = db.collection("media_uploads");
  const target = { id: p_id, owner_id: actor };
  if (action === "claim" && p_claim) return (await jobs.updateOne({
    ...target, expires_at: { $gt: timestamp() }, $or: [{ state: "queued" }, { state: "working", lease_until: { $lte: timestamp() } }],
  }, { $set: { state: "working", claim: p_claim, lease_until: future(600_000) } }, { session })).modifiedCount === 1;
  if (action === "cancel") {
    const job = await jobs.findOne({ ...target, state: { $in: ["queued", "working", "cancelled"] },
      ...(p_claim ? { claim: p_claim } : { $or: [{ state: { $ne: "working" } }, { lease_until: { $lte: timestamp() } }] }) }, { session });
    if (!job) return false;
    if (job.provider === "cloudinary" && typeof job.cloudinary_public_id === "string") {
      const deleted = await deleteCloudinaryAsset(job.cloudinary_public_id, job.cloudinary_resource_type === "video" ? "video" : "image", "authenticated");
      // Do not mark a provider-backed upload clean when the provider could not
      // confirm removal. Keeping the job retriable prevents an orphaned asset.
      if (!deleted.ok) return false;
    }
    const cancelled = await jobs.updateOne({ id: job.id, owner_id: actor, state: job.state }, { $set: { state: "cancelled", claim: null, lease_until: null } }, { session });
    return cancelled.matchedCount === 1;
  }
  if (action === "clean") return (await jobs.updateOne({
    ...target, state: { $in: ["complete", "cancelled"] }, expires_at: { $lte: timestamp() },
  }, { $set: { cleaned_at: timestamp() } }, { session })).modifiedCount === 1;
  return false;
}

export async function finishMedia(db: Db, session: ClientSession, actor: string, input: unknown, policy: MediaPolicy) {
  const dimension = z.number().int().min(1).max(30000);
  const size = z.number().int().min(1).max(maxBytes);
  const a = z.object({ p_id: z.uuid(), p_claim: z.uuid(), p_size: size, p_width: dimension, p_height: dimension,
    p_preview_size: size.optional(), p_preview_width: dimension.optional(), p_preview_height: dimension.optional() }).parse(input);
  const job = await db.collection("media_uploads").findOne({ id: a.p_id, owner_id: actor,
    state: "working", claim: a.p_claim, lease_until: { $gt: timestamp() }, expires_at: { $gt: timestamp() } }, { session });
  if (!job) throw invalid();
  if (!policy.uploadsAvailable || (job.provider ?? "gridfs") !== policy.provider) throw new CmsError("55000", "This upload cannot be finalized under the current storage configuration.", 503);
  if (job.provider === "cloudinary") {
    const type = job.cloudinary_resource_type === "video" ? "video" : "image";
    const publicId = typeof job.cloudinary_public_id === "string" ? job.cloudinary_public_id : "";
    if (publicId !== `reenusri/${actor}/${a.p_id}`) throw invalid();
    const asset = verifyCloudinaryAsset(await getCloudinaryAsset(publicId, type, "authenticated"), {
      publicId, resourceType: type, mime: job.mime_type, size: job.size_bytes,
    });
    if (!asset) throw invalid();
    const mime = `${type}/${String(asset.format).toLowerCase() === "jpg" ? "jpeg" : String(asset.format).toLowerCase()}`;
    await db.collection("media_assets").updateOne({ path: job.output_path }, { $setOnInsert: record({
      path: job.output_path, title: job.title, alt_text: job.alt_text, mime_type: mime, size_bytes: asset.bytes,
      width: Number.isInteger(asset.width) ? asset.width : null, height: Number.isInteger(asset.height) ? asset.height : null,
      provider: "cloudinary", cloudinary_asset_id: asset.asset_id ?? null, cloudinary_public_id: asset.public_id,
      resource_type: type, delivery_type: asset.type, format: asset.format,
      version: String(asset.version ?? ""), uploaded_by: actor, archived_at: null,
    }) }, { session, upsert: true });
    if (job.make_gallery_draft) {
      const id = randomUUID();
      await db.collection("gallery").insertOne(record({ id, slug: "look-" + id, title: job.title, media_path: job.output_path,
        thumbnail_path: null, alt_text: job.alt_text || null, publication_status: "draft", media_type: type,
        archived_at: null, display_order: 0 }), { session });
    }
    await db.collection("media_uploads").updateOne({ id: a.p_id }, { $set: { state: "complete", claim: null, lease_until: null } }, { session });
    return null;
  }
  const mime = String(job.mime_type).startsWith("image/") ? "image/webp" : job.mime_type;
  const preview = Boolean(a.p_preview_size && a.p_preview_width && a.p_preview_height && job.preview_path);
  const files = db.collection("cms_files.files");
  const plans = [{ path: job.output_path, size: a.p_size, width: a.p_width, height: a.p_height, mime },
    ...(preview ? [{ path: job.preview_path, size: a.p_preview_size, width: a.p_preview_width, height: a.p_preview_height, mime: "image/webp" }] : [])];
  for (const plan of plans) {
    const stored = await files.findOne({ filename: filepath(outputBucket, plan.path), length: plan.size, "metadata.contentType": plan.mime }, { session });
    if (!stored) throw invalid();
    if (String(plan.mime).startsWith("image/")) {
      // Revalidate the persisted output at the Express boundary, even if a
      // caller bypasses the Next.js image processing action.
      try {
        const chunks: Buffer[] = [];
        let length = 0;
        for await (const chunk of mediaStore(db).openDownloadStream(stored._id)) {
          const bytes = Buffer.from(chunk);
          length += bytes.length;
          if (length > maxBytes) throw invalid();
          chunks.push(bytes);
        }
        const decoded = sharp(Buffer.concat(chunks), { limitInputPixels: 32_000_000, failOn: "error" });
        const metadata = await decoded.metadata();
        if (metadata.format !== "webp" || metadata.width !== plan.width || metadata.height !== plan.height || (metadata.pages ?? 1) !== 1) throw invalid();
        await decoded.raw().toBuffer();
      } catch { throw invalid(); }
    }
    await db.collection("media_assets").insertOne(record({ path: plan.path, title: job.title, alt_text: job.alt_text,
      mime_type: plan.mime, size_bytes: plan.size, width: plan.width, height: plan.height }), { session });
  }
  if (job.make_gallery_draft) {
    const id = randomUUID();
    await db.collection("gallery").insertOne(record({ id, slug: "look-" + id, title: job.title, media_path: job.output_path,
      thumbnail_path: preview ? job.preview_path : null, alt_text: job.alt_text || null, publication_status: "draft",
      media_type: mime.startsWith("video/") ? "video" : "image", archived_at: null, display_order: 0 }), { session });
  }
  await db.collection("media_uploads").updateOne({ id: a.p_id }, { $set: { state: "complete", claim: null, lease_until: null } }, { session });
  return null;
}

function pathFrom(req: Request) {
  const bucket = String(req.params.bucket);
  const path = req.params.folder + "/" + req.params.file;
  if (![tempBucket, outputBucket].includes(bucket) || !mediaPathPattern.test(path)) throw invalid();
  return { bucket, path };
}

interface Grant {
  _id: string;
  scope: "read" | "upload";
  path: string;
  sessionHash?: string;
  expires: Date;
  consumed?: boolean;
}

export function mediaRouter(db: Db, key: string, frontend: string) {
  const router = Router();
  const bytes = raw({ type: () => true, limit: "51mb" });
  const grants = db.collection<Grant>("media_grants");
  const grid = mediaStore(db);
  const stored = (bucket: string, path: string) => grid.find({ filename: filepath(bucket, path) }).limit(1).next();
  async function signed(req: Request, scope: Grant["scope"]) {
    const rawToken = tokenSchema.safeParse(req.query.token);
    if (!rawToken.success) throw invalid();
    const { bucket, path } = pathFrom(req);
    const grant = await grants.findOne({ _id: digest(rawToken.data), scope, path: filepath(bucket, path), expires: { $gt: new Date() }, consumed: { $ne: true } });
    if (!grant) throw invalid();
    let actor: string | null = null;
    if (grant.sessionHash) {
      const user = await identifySession(db, grant.sessionHash);
      if (!user) throw invalid();
      actor = user.id;
    }
    if (scope === "read" && await db.collection("media_assets").findOne({ path, lifecycle_status: { $in: ["deletion_pending", "deletion_failed", "deleted"] } })) throw invalid();
    if (scope === "read" && !actor && !await mediaIsPublic(db, path)) throw invalid();
    return { grant, bucket, path, actor };
  }
  async function stream(req: Request, res: Response, bucket: string, path: string) {
    const asset = bucket === outputBucket ? await db.collection("media_assets").findOne({ path, provider: "cloudinary", archived_at: null }) : null;
    if (asset) {
      const [owner, fileName] = path.split("/");
      const identifier = fileName.split(".")[0];
      if (asset.delivery_type !== "authenticated" || asset.cloudinary_public_id !== `reenusri/${owner}/${identifier}`
        || !z.uuid().safeParse(asset.id).success || !asset.cloudinary_asset_id
        || !["image", "video"].includes(asset.resource_type)) throw invalid();
      const url = cloudinaryPrivateDownloadUrl(asset.cloudinary_public_id, asset.format, asset.resource_type);
      if (!url) throw invalid();
      let response: globalThis.Response;
      try { response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) }); }
      catch { throw new CmsError("58000", "Media provider is unavailable.", 503); }
      if (!response.ok || !response.body) throw new CmsError("58000", "Media provider is unavailable.", 503);
      const contentLength = Number(response.headers.get("content-length"));
      if (!Number.isSafeInteger(contentLength) || contentLength <= 0 || contentLength > maxBytes || contentLength !== asset.size_bytes) throw invalid();
      res.set({ "Content-Type": asset.mime_type, "Content-Length": String(contentLength), "Cache-Control": "private, no-store" });
      if (req.method === "HEAD") { res.end(); return; }
      await pipeline(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream), res);
      return;
    }
    const file = await stored(bucket, path);
    if (!file) throw invalid();
    const range = req.get("range");
    let start = 0;
    let end = file.length;
    if (range) {
      const value = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!value) return res.status(416).set("Content-Range", "bytes */" + file.length).end();
      start = Number(value[1]);
      end = value[2] ? Math.min(file.length, Number(value[2]) + 1) : end;
      if (start >= end) return res.status(416).set("Content-Range", "bytes */" + file.length).end();
      res.status(206).set("Content-Range", `bytes ${start}-${end - 1}/${file.length}`);
    }
    res.set({ "Content-Type": String(file.metadata?.contentType ?? "application/octet-stream"),
      "Content-Length": String(end - start), "Accept-Ranges": "bytes" });
    if (req.method === "HEAD") { res.end(); return; }
    await pipeline(grid.openDownloadStream(file._id, { start, end }), res);
  }

  router.use((req, res, next) => {
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    if (req.get("origin") === frontend) res.set({ "Access-Control-Allow-Origin": frontend, Vary: "Origin",
      "Access-Control-Allow-Methods": "GET,HEAD,PUT,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,Cache-Control,Range" });
    if (req.method === "OPTIONS") return res.sendStatus(req.get("origin") === frontend ? 204 : 403);
    next();
  });
  router.get("/object/sign/:bucket/:folder/:file", async (req, res) => {
    const { bucket, path } = await signed(req, "read");
    await stream(req, res, bucket, path);
  });
  router.put("/object/upload/sign/:bucket/:folder/:file", bytes, async (req, res) => {
    const { bucket, path, actor, grant } = await signed(req, "upload");
    const item = await db.collection("media_uploads").findOne({ owner_id: actor, source_path: path, state: "queued", expires_at: { $gt: timestamp() },
      provider: { $ne: "cloudinary" } });
    if (!item || bucket !== tempBucket || !Buffer.isBuffer(req.body) || req.body.length !== item.size_bytes || req.get("Content-Type") !== item.mime_type) throw invalid();
    if (!(await grants.updateOne({ _id: grant._id, consumed: { $ne: true } }, { $set: { consumed: true } })).modifiedCount) throw invalid();
    await store(db, filepath(bucket, path), req.body, item.mime_type);
    res.json({ Key: filepath(bucket, path) });
  });
  router.use(async (req, res, next) => {
    if (!secretMatches(req.get("x-cms-key"), key)) throw new CmsError("42501", "Access denied.", 401);
    res.locals.actor = await identify(db, req.get("x-cms-session"));
    next();
  });
  async function issue(req: Request, res: Response, scope: Grant["scope"]) {
    const { bucket, path } = pathFrom(req);
    const actor = res.locals.actor;
    const session = req.get("x-cms-session");
    if (scope === "upload") {
      if (bucket !== tempBucket || !actor || !await db.collection("media_uploads").findOne({
        owner_id: actor.id, source_path: path, state: "queued", expires_at: { $gt: timestamp() }, provider: { $ne: "cloudinary" },
      })) throw invalid();
    } else {
      if (await db.collection("media_assets").findOne({ path, lifecycle_status: { $in: ["deletion_pending", "deletion_failed", "deleted"] } })) throw invalid();
      const cloud = bucket === outputBucket && await db.collection("media_assets").findOne({ path, provider: "cloudinary", archived_at: null, delivery_type: "authenticated" });
      if (bucket !== outputBucket || (!cloud && !await stored(bucket, path)) || (!actor && !await mediaIsPublic(db, path))) throw invalid();
    }
    const token = newToken();
    await grants.insertOne({ _id: digest(token), scope, path: filepath(bucket, path), expires: new Date(Date.now() + (scope === "upload" ? 600_000 : 90_000)),
      ...(session && actor ? { sessionHash: digest(session) } : {}) });
    const url = (scope === "upload" ? "/object/upload/sign/" : "/object/sign/") + filepath(bucket, path) + "?token=" + token;
    res.json(scope === "upload" ? { url } : { signedURL: url });
  }
  router.post("/object/upload/sign/:bucket/:folder/:file", (req, res) => issue(req, res, "upload"));
  router.post("/object/sign/:bucket/:folder/:file", (req, res) => issue(req, res, "read"));
  router.get("/object/info/:bucket/:folder/:file", async (req, res) => {
    const { bucket, path } = pathFrom(req);
    if (!res.locals.actor || bucket !== tempBucket || !path.startsWith(res.locals.actor.id + "/")) throw invalid();
    const file = await stored(bucket, path);
    if (!file) throw invalid();
    res.json({ size: file.length, content_type: file.metadata?.contentType });
  });
  router.get(["/object/:bucket/:folder/:file", "/object/authenticated/:bucket/:folder/:file"], async (req, res) => {
    const { bucket, path } = pathFrom(req);
    if (!res.locals.actor || bucket !== tempBucket || !path.startsWith(res.locals.actor.id + "/")) throw invalid();
    await stream(req, res, bucket, path);
  });
  router.post("/object/:bucket/:folder/:file", bytes, async (req, res) => {
    const { bucket, path } = pathFrom(req);
    if (!res.locals.actor || bucket !== outputBucket || !Buffer.isBuffer(req.body) || !await db.collection("media_uploads").findOne({
      owner_id: res.locals.actor.id, state: "working", provider: { $ne: "cloudinary" }, $or: [{ output_path: path }, { preview_path: path }],
    })) throw invalid();
    const request = new Request("http://localhost", { method: "POST", headers: { "Content-Type": req.get("Content-Type") ?? "" }, body: new Uint8Array(req.body) });
    const form = await request.formData();
    const file = [...form.values()].find(item => item instanceof File);
    if (!(file instanceof File) || !Object.hasOwn(mediaExtensions, file.type)) throw invalid();
    await store(db, filepath(bucket, path), Buffer.from(await file.arrayBuffer()), file.type);
    res.json({ Key: filepath(bucket, path), Id: path });
  });
  router.delete("/object/:bucket", (req, res, next) => raw({ type: "application/json", limit: "12kb" })(req, res, next), async (req, res) => {
    const bucket = String(req.params.bucket);
    if (!res.locals.actor || ![tempBucket, outputBucket].includes(bucket)) throw invalid();
    const { prefixes } = z.object({ prefixes: z.array(z.string().regex(mediaPathPattern)).max(10) }).parse(JSON.parse(req.body.toString()));
    for (const path of prefixes) {
      if (bucket === tempBucket && !path.startsWith(res.locals.actor.id + "/")) throw invalid();
      if (bucket === outputBucket && await db.collection("media_assets").findOne({ path })) throw invalid();
      const file = await stored(bucket, path);
      if (file) await grid.delete(file._id);
    }
    res.json([]);
  });
  return router;
}
