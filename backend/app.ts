import express, { type ErrorRequestHandler } from "express";
import { MongoServerError, type Db, type MongoClient } from "mongodb";
import { z } from "zod";
import { changePassword, consumePasswordRecovery, countAttempt, createPasswordRecovery, emailSchema, identify, revokeSession, secretMatches, signIn } from "./auth";
import { availability, bookingCalendar, bookingList, bookingSettings, courseAdmission, intake, jsonObject, offlineBooking, updateBooking } from "./appointments";
import { courseBatches, portfolio } from "./catalogue";
import { saveContent, saveSyllabus, transitionContent, updateMediaRecord } from "./content";
import { deleteMediaSafely } from "./media-lifecycle";
import { cleanMediaReconciliation, scanMediaReconciliation } from "./media-reconciliation";
import { audit, CmsError, timestamp, writeAtomically } from "./database";
import { beginMedia, finishMedia, mediaJobAction, mediaRouter } from "./media";
import { mediaPathPattern, readRecords } from "./queries";
import { mediaPolicy } from "./media-config";

export function createApplication(client: MongoClient, db: Db, config: { key: string; frontend: string; cloudinaryTestOnly?: boolean }) {
  if (config.key.length < 32) throw new Error("Set a server-only MONGO_API_KEY of at least 32 characters.");
  if (config.cloudinaryTestOnly && (!process.env.NODE_TEST_CONTEXT || !/^reenusri_test_[a-f0-9]{32}$/.test(db.databaseName)
    || !client.options.hosts.length || client.options.hosts.some(host => host.host !== "127.0.0.1"))) {
    throw new Error("Cloudinary test uploads require the isolated local test fixture.");
  }
  const media = mediaPolicy(process.env, config.cloudinaryTestOnly === true);
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" });
    next();
  });
  app.get("/health", async (_req, res) => {
    await db.command({ ping: 1 });
    res.json({ status: "ok" });
  });
  app.use("/storage/v1", mediaRouter(db, config.key, config.frontend));
  app.use((req, res, next) => {
    if (!secretMatches(req.get("x-cms-key"), config.key)) return res.status(401).json({ code: "42501", message: "Access denied." });
    next();
  });
  app.use(express.json({ limit: "512kb" }));
  app.post("/cms/auth/sign-in", async (req, res) => {
    try {
      await countAttempt(db, "login-global", "all", 240, 15 * 60_000);
      res.json(await signIn(db, req.body));
    } catch (error) {
      if (error instanceof CmsError && error.status === 401) console.warn("[cms-auth] credentials rejected");
      else if (error instanceof CmsError && error.status === 429) console.warn("[cms-auth] sign-in rate limited");
      throw error;
    }
  });
  app.post("/cms/auth/recovery/request", async (req, res) => {
    // Never issue a deliverable secret unless an approved sender can carry it.
    // The response intentionally remains generic to prevent account enumeration.
    const deliveryEnabled = process.env.EMAIL_NOTIFICATIONS_ENABLED === "true" && process.env.EMAIL_PROVIDER === "approved";
    if (deliveryEnabled) {
      try { await createPasswordRecovery(db, emailSchema.safeParse(req.body?.email).success ? req.body.email : "invalid@example.invalid"); }
      catch (error) { if (!(error instanceof CmsError) || error.code !== "P0429") throw error; }
    }
    res.status(202).json({ accepted: true, delivery: "unavailable" });
  });
  app.post("/cms/auth/recovery/consume", async (req, res) => {
    await consumePasswordRecovery(client, db, req.body);
    res.sendStatus(204);
  });
  app.use(async (req, res, next) => {
    res.locals.user = await identify(db, req.get("x-cms-session"));
    next();
  });
  app.get("/cms/auth/session", (req, res) => {
    if (!res.locals.user || !req.get("x-cms-session")) throw new CmsError("42501", "Sign in to continue.", 401);
    res.json(res.locals.user);
  });
  app.get("/cms/media/status", (_req, res) => {
    if (!res.locals.user) throw new CmsError("42501", "Administrator access required.", 403);
    res.json({ provider: media.provider, uploadsAvailable: media.uploadsAvailable, message: media.message,
      cloudinary: media.cloudinaryConfigured ? "configured_not_verified" : "not_configured" });
  });
  app.post("/cms/auth/sign-out", async (req, res) => {
    await revokeSession(db, req.get("x-cms-session"));
    res.sendStatus(204);
  });
  app.post("/cms/auth/password", async (req, res) => {
    if (!res.locals.user) throw new CmsError("42501", "Sign in to continue.", 401);
    await changePassword(db, res.locals.user.id, req.body?.password);
    res.sendStatus(204);
  });
  app.get("/rest/v1/:table", async (req, res) => {
    const url = new URL(req.originalUrl, "http://localhost");
    const result = await readRecords(db, req.params.table, url.searchParams, res.locals.user?.id ?? null,
      (req.get("Prefer") ?? "").includes("count=exact"), req.method === "HEAD");
    if (result.total !== null) res.set("Content-Range", result.data.length
      ? `${result.offset}-${result.offset + result.data.length - 1}/${result.total}` : `*/${result.total}`);
    res.json(result.data);
  });
  app.post("/rest/v1/rpc/:name", async (req, res) => {
    const action = req.params.name;
    const data = req.body ?? {};
    if (action === "portfolio_items") return res.json(await portfolio(db, data));
    if (action === "public_course_batches") return res.json(await courseBatches(db, data));
    if (action === "submit_notification_intake") {
      const input = jsonObject.parse(data.p_values);
      const identity = z.string().max(40).parse(input.customer_phone ?? input.phone);
      await countAttempt(db, "intake", identity.replace(/[+\s()-]/g, ""), 10, 15 * 60_000);
      const reference = await writeAtomically(client, db, session => intake(db, session, data));
      return res.json(reference);
    }
    const actor: string | undefined = res.locals.user?.id;
    if (!actor) throw new CmsError("42501", "Administrator access required.", 403);
    if (action === "cms_booking_list") return res.json(await bookingList(db, data));
    if (action === "cms_booking_calendar") return res.json(await bookingCalendar(db, data));
    if (action === "cms_remove_media") {
      await countAttempt(db, "media-delete", actor, 30, 15 * 60_000);
      await deleteMediaSafely(client, db, actor, z.string().regex(mediaPathPattern).parse(data.p_path));
      return res.json(null);
    }
    if (action === "cms_media_reconciliation_scan") {
      await countAttempt(db, "media-reconciliation-scan", actor, 20, 15 * 60_000);
      return res.json(await scanMediaReconciliation(db, data));
    }
    if (action === "cms_media_reconciliation_cleanup") {
      await countAttempt(db, "media-reconciliation-cleanup", actor, 10, 15 * 60_000);
      return res.json(await cleanMediaReconciliation(client, db, actor, data));
    }
    const result = await writeAtomically(client, db, async session => {
      switch (action) {
        case "cms_save": return saveContent(db, session, actor, data);
        case "cms_transition": return transitionContent(db, session, actor, data);
        case "cms_save_course_syllabus": return saveSyllabus(db, session, actor, data);
        case "cms_update_course_enquiry": return courseAdmission(db, session, actor, data);
        case "cms_create_booking": return offlineBooking(db, session, actor, data, false);
        case "cms_convert_enquiry": return offlineBooking(db, session, actor, data, true);
        case "cms_update_booking": return updateBooking(db, session, actor, data);
        case "cms_booking_settings": return bookingSettings(db, session, data);
        case "cms_save_artist_availability": return availability(db, session, data);
        case "cms_begin_media_upload":
          await countAttempt(db, "media-upload", actor, 30, 15 * 60_000);
          return beginMedia(db, session, actor, data, media);
        case "cms_claim_media_upload": return mediaJobAction(db, session, actor, data, "claim");
        case "cms_cancel_media_upload": return mediaJobAction(db, session, actor, data, "cancel");
        case "cms_mark_media_upload_clean": return mediaJobAction(db, session, actor, data, "clean");
        case "cms_finish_media_upload": return finishMedia(db, session, actor, data, media);
        case "cms_update_media": return updateMediaRecord(db, session, actor, data);
        case "cms_update_profile": {
          const name = z.string().trim().min(1).max(100).parse(data.p_display_name);
          await db.collection("admin_profiles").updateOne({ id: actor, is_active: true }, { $set: { display_name: name, updated_at: timestamp() } }, { session });
          await audit(db, actor, "admin_profiles", "updated", actor, session);
          return null;
        }
        case "cms_notification_read": {
          const id = z.uuid().nullish().parse(data.p_id);
          await db.collection("notifications").updateMany({ recipient_id: actor, read_at: null, ...(id ? { id } : {}) }, { $set: { read_at: timestamp() } }, { session });
          return null;
        }
        case "cms_revoke_notification_consent": {
          const id = z.uuid().parse(data.p_id);
          const kind = z.enum(["booking", "enquiry"]).parse(data.p_kind);
          await db.collection("notification_consents").updateOne({ [kind + "_id"]: id }, { $set: { revoked_at: timestamp(), email_allowed: false, whatsapp_allowed: false } }, { session });
          return null;
        }
        default: throw new CmsError("42883", "This operation is unavailable for this backend.", 404);
      }
    });
    res.json(result ?? null);
  });
  const respond: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) { next(error); return; }
    if (error instanceof CmsError) { res.status(error.status).json({ code: error.code, message: error.message }); return; }
    if (error instanceof z.ZodError || error instanceof SyntaxError) { res.status(400).json({ code: "22023", message: "Check the submitted fields." }); return; }
    if (error instanceof MongoServerError && error.code === 11000) { res.status(409).json({ code: "23505", message: "This record already exists." }); return; }
    if (typeof error === "object" && error && "status" in error && error.status === 413) {
      res.status(413).json({ code: "22023", message: "The upload exceeds the size limit." }); return;
    }
    res.status(503).json({ code: "58000", message: "The backend is temporarily unavailable." });
  };
  app.use(respond);
  return app;
}
