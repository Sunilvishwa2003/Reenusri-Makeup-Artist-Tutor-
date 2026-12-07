import { randomBytes } from "node:crypto";
import type { Db, ClientSession, Document, Filter } from "mongodb";
import { z } from "zod";
import { bookingToday, localDateTimeValue } from "@reenusri/shared/lib/bookings/time";
import { availabilityBlock, availabilityHours, bookingInput, bookingSettingsInput, bookingUpdate, enquiryInput, offlineSource } from "@reenusri/shared/lib/validation/booking";
import { bookingTransitions, type BookingStatus } from "@reenusri/shared/types/booking";
import { courseEnquirySchema } from "@reenusri/shared/lib/validation/course";
import { audit, CmsError, published, record, settingsId, timestamp, versionAfter } from "./database";
import { digest } from "./auth";
import { escapeRegex, rowProjection } from "./queries";
import { queueNotificationEvent } from "./notification-outbox";

export const jsonObject = z.record(z.string(), z.unknown());
const appointmentError = (message: string) => new CmsError("23514", message);
const stale = () => new CmsError("40001", "The record changed. Reload it before saving again.", 409);
const invalid = (message: string) => new CmsError("22023", message);
const bookingRef = (prefix: string) => prefix + "-" + new Date().getUTCFullYear() + "-" + randomBytes(7).toString("hex").toUpperCase();
const timeOfDay = (value: string) => value.length === 5 ? value + ":00" : value;

function asForm(values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [
    key, value === true ? "on" : value === false || value === null ? "" : typeof value === "number" ? String(value) : value,
  ]));
}

function appointmentInstant(local: string, timezone: string) {
  const target = local.length === 16 ? local + ":00" : local;
  const targetMs = Date.parse(target + "Z");
  let instant = targetMs;
  for (let attempt = 0; attempt < 4; attempt++) {
    const comparison = localDateTimeValue(new Date(instant), timezone);
    if (comparison === target) return new Date(instant).toISOString();
    instant += targetMs - Date.parse(comparison + "Z");
  }
  throw appointmentError("Choose a valid local time.");
}

async function siteSettings(db: Db, session?: ClientSession) {
  const settings = await db.collection("site_settings").findOne({ id: settingsId }, { session });
  if (!settings) throw invalid("Booking is unavailable.");
  return settings;
}

async function reservedArtist(db: Db, session: ClientSession, id: string, serviceIds: string[]) {
  const exists = await db.collection("artists").findOne({ id, ...published }, { session });
  const offers = await db.collection("artist_services").countDocuments({ artist_id: id, service_id: { $in: serviceIds } }, { session });
  return Boolean(exists && offers === serviceIds.length);
}

async function findServices(db: Db, session: ClientSession, ids: string[], isBooking: boolean) {
  const rows = await db.collection("services").find({ ...published, id: { $in: ids }, ...(isBooking ? { is_bookable: true } : {}) }, { session }).toArray();
  if (rows.length !== ids.length) throw appointmentError("A selected service is unavailable.");
  for (const service of rows) {
    if (service.category_id && !await db.collection("categories").findOne({ id: service.category_id, ...published }, { session })) {
      throw appointmentError("A selected service is unavailable.");
    }
  }
  return rows;
}

async function createBooking(db: Db, session: ClientSession, key: string, raw: Record<string, unknown>, source: string, actor?: string, enquiry?: string) {
  const parsed = bookingInput.parse(asForm(raw));
  const signature = digest(JSON.stringify(parsed));
  const prior = await db.collection("bookings").findOne({ request_key: key }, { session });
  if (prior) {
    if (signature !== prior.request_digest || source !== prior.booking_source || (enquiry ?? null) !== (prior.enquiry_id ?? null)) throw invalid("This request key was already used.");
    return prior;
  }
  const settings = await siteSettings(db, session);
  if (parsed.event_date < bookingToday(settings.booking_timezone) || !settings.booking_event_types.includes(parsed.event_type)) {
    throw appointmentError("Choose an available event type and a future event date.");
  }
  const services = await findServices(db, session, parsed.service_ids, true);
  if (parsed.preferred_artist_id && !await reservedArtist(db, session, parsed.preferred_artist_id, parsed.service_ids)) {
    throw appointmentError("The selected artist does not offer every selected service.");
  }
  if (!actor && !parsed.consent) throw invalid("Consent is required.");
  const { service_ids: ids, consent, ...values } = parsed;
  const estimate = services.every(service => typeof service.price_inr === "number")
    ? services.reduce((total, service) => total + Number(service.price_inr), 0) : null;
  const booking = record({
    ...values, service_id: ids[0], booking_reference: bookingRef("RMB"), status: "pending",
    request_key: key, request_digest: signature, booking_source: source, enquiry_id: enquiry ?? null,
    privacy_consent_at: consent ? timestamp() : null,
    assigned_artist_id: null, scheduled_start_at: null, scheduled_end_at: null, estimated_amount_inr: estimate, final_amount_inr: null,
  });
  await db.collection("bookings").insertOne(booking, { session });
  await db.collection("booking_services").insertMany(services.map(service => record({
    booking_id: booking.id, service_id: service.id, service_name: service.title, price_inr: service.price_inr ?? null,
    price_type: service.price_type, duration_minutes: service.duration_minutes ?? null,
  })), { session });
  await db.collection("booking_status_history").insertOne(record({ booking_id: booking.id, previous_status: null,
    new_status: "pending", changed_by: actor ?? null, reason: null }), { session });
  return booking;
}

async function saveEnquiry(db: Db, session: ClientSession, key: string, values: Document, prefix: string) {
  const signature = digest(JSON.stringify(values));
  const existing = await db.collection("enquiries").findOne({ request_key: key }, { session });
  if (existing) {
    if (existing.request_digest !== signature) throw invalid("This request key was already used.");
    return String(existing.reference);
  }
  const entry = record({ ...values, reference: bookingRef(prefix), request_key: key, request_digest: signature, status: "new", privacy_consent_at: timestamp() });
  await db.collection("enquiries").insertOne(entry, { session });
  return String(entry.reference);
}

export async function intake(db: Db, session: ClientSession, input: unknown) {
  const args = z.object({
    p_kind: z.enum(["booking", "enquiry", "course"]), p_request: z.uuid(), p_values: jsonObject,
    p_preferences: z.record(z.string(), z.boolean()).optional(),
  }).parse(input);
  let id: string;
  let reference: string;
  if (args.p_kind === "booking") {
    const booking = await createBooking(db, session, args.p_request, args.p_values, "website");
    id = booking.id;
    reference = booking.booking_reference;
  } else {
    let values: Document;
    if (args.p_kind === "course") {
      const raw = args.p_values;
      const parsed = courseEnquirySchema.parse({
        request: args.p_request, course: raw.slug, name: raw.name, phone: raw.phone, email: raw.email ?? "",
        batch: raw.batch ?? "", mode: raw.mode ?? "", experience: raw.experience ?? "", message: raw.message ?? "",
        consent: raw.consent === true ? "on" : "", website: "",
      });
      const course = await db.collection("courses").findOne({ slug: parsed.course, ...published, accepts_enquiries: true }, { session });
      if (!course) throw invalid("This course is unavailable for enquiries.");
      if (parsed.batch) await openBatch(db, session, course.id, parsed.batch);
      values = {
        enquiry_type: "course", course_id: course.id, batch_id: parsed.batch || null, customer_name: parsed.name,
        customer_phone: parsed.phone, customer_email: parsed.email || null, preferred_mode: parsed.mode || null,
        experience: parsed.experience || null, message: parsed.message || null,
      };
    } else {
      const parsed = enquiryInput.parse(asForm(args.p_values));
      if (parsed.service_id) await findServices(db, session, [parsed.service_id], false);
      const { consent, ...rest } = parsed;
      if (!consent) throw invalid("Consent is required.");
      values = rest;
    }
    reference = await saveEnquiry(db, session, args.p_request, values, args.p_kind === "course" ? "COURSE" : "ENQ");
    const saved = await db.collection("enquiries").findOne({ reference }, { session });
    id = String(saved?.id);
  }
  const kind = args.p_kind === "booking" ? "booking_id" : "enquiry_id";
  await db.collection("notification_consents").updateOne({ [kind]: id }, { $setOnInsert: record({
    [kind]: id, email_allowed: args.p_preferences?.email === true, whatsapp_allowed: args.p_preferences?.whatsapp === true,
    reminders_allowed: args.p_preferences?.reminders === true, captured_at: timestamp(), revoked_at: null,
  }) }, { session, upsert: true });
  const booking = args.p_kind === "booking";
  const course = args.p_kind === "course";
  const category = booking ? "bookings" : course ? "courses" : "enquiries";
  const eventType = booking ? "booking_requested" : course ? "course_enquiry_created" : "enquiry_received";
  const title = booking ? "New booking request" : course ? "New course enquiry" : "New customer enquiry";
  const admins = await db.collection("admin_profiles").distinct("id", { is_active: true }, { session });
  const dedupeKey = eventType + ":" + id;
  for (const recipient of admins) {
    await db.collection("notifications").updateOne({ recipient_id: recipient, dedupe_key: dedupeKey }, { $setOnInsert: record({
      recipient_id: recipient, dedupe_key: dedupeKey, event_type: eventType, category, title, event_id: null,
      reference, related_id: id, read_at: null,
    }) }, { session, upsert: true });
  }
  await queueNotificationEvent(db, session, { eventType, category, relatedId: id, reference, audience: "admin" });
  return reference;
}

export async function offlineBooking(db: Db, session: ClientSession, admin: string, input: unknown, convert: boolean) {
  const args = z.object({ p_request: z.uuid(), p_values: jsonObject, p_source: offlineSource, p_id: z.uuid().optional(), p_expected: z.iso.datetime().optional() }).parse(input);
  const enquiry = convert ? await db.collection("enquiries").findOne({ id: args.p_id }, { session }) : null;
  if (convert && (!enquiry || enquiry.course_id || enquiry.converted_booking_id || enquiry.updated_at !== args.p_expected)) throw stale();
  const booking = await createBooking(db, session, args.p_request, args.p_values, args.p_source, admin, enquiry?.id);
  if (enquiry) await db.collection("enquiries").updateOne({ id: enquiry.id }, { $set: {
    converted_booking_id: booking.id, status: "resolved", updated_at: versionAfter(enquiry.updated_at),
  } }, { session });
  return booking.id;
}

export async function updateBooking(db: Db, session: ClientSession, admin: string, input: unknown) {
  const args = z.object({ p_id: z.uuid(), p_expected: z.iso.datetime(), p_values: jsonObject }).parse(input);
  const values = bookingUpdate.parse(asForm(args.p_values));
  const before = await db.collection("bookings").findOne({ id: args.p_id }, { session });
  if (!before || before.updated_at !== args.p_expected) throw stale();
  const status = before.status as BookingStatus;
  if (values.status !== status && !bookingTransitions[status]?.includes(values.status)) throw appointmentError("This booking status change is not allowed.");
  if (!bookingTransitions[status]?.length) throw appointmentError("Closed appointments are locked.");
  const settings = await siteSettings(db, session);
  const start = values.start_local ? appointmentInstant(values.start_local, settings.booking_timezone) : null;
  const end = values.end_local ? appointmentInstant(values.end_local, settings.booking_timezone) : null;
  if (start && end && end <= start) throw appointmentError("The appointment end must be after its start.");
  if (status === "confirmed" && values.status === "confirmed" &&
    (before.scheduled_start_at !== start || before.scheduled_end_at !== end || before.assigned_artist_id !== values.assigned_artist_id)) {
    throw appointmentError("Request a reschedule before moving a confirmed appointment.");
  }
  if (values.status === "completed" && (!before.scheduled_end_at || before.scheduled_end_at > timestamp())) throw appointmentError("The appointment has not ended.");
  if (values.status !== status && ["rejected", "cancelled", "reschedule_requested"].includes(values.status) && !values.reason) {
    throw appointmentError("Enter a reason for changing the booking status.");
  }
  if (values.status === "confirmed") {
    if (!values.assigned_artist_id || !start || !end || start <= timestamp() || !values.event_date) {
      throw appointmentError("Assign an artist and a valid future appointment time.");
    }
    const artist = values.assigned_artist_id;
    const services = await db.collection("booking_services").find({ booking_id: before.id }, { session }).toArray();
    if (!await reservedArtist(db, session, artist, services.map(service => service.service_id))) {
      throw appointmentError("The assigned artist must offer every selected service.");
    }
    const duration = services.reduce((sum, service) => sum + Number(service.duration_minutes ?? 0), 0);
    if (Date.parse(end) - Date.parse(start) < duration * 60_000) throw appointmentError("The appointment is shorter than the saved service durations.");
    const startLocal = localDateTimeValue(start, settings.booking_timezone);
    const endLocal = localDateTimeValue(end, settings.booking_timezone);
    const day = new Date(values.event_date + "T00:00:00Z").getUTCDay();
    const slots = await db.collection("artist_availability").find({ artist_id: artist, day_of_week: day }, { session }).toArray();
    const available = slots.some(slot => slot.is_available && (!slot.effective_from || slot.effective_from <= values.event_date!) &&
      (!slot.effective_until || slot.effective_until >= values.event_date!) &&
      startLocal.slice(11) >= timeOfDay(slot.start_time) && endLocal.slice(11) <= timeOfDay(slot.end_time));
    const unavailable = slots.some(slot => !slot.is_available && (!slot.effective_from || slot.effective_from <= values.event_date!) &&
      (!slot.effective_until || slot.effective_until >= values.event_date!) &&
      startLocal.slice(11) < timeOfDay(slot.end_time) && endLocal.slice(11) > timeOfDay(slot.start_time));
    if (startLocal.slice(0, 10) !== values.event_date || endLocal.slice(0, 10) !== values.event_date || !available || unavailable) {
      throw appointmentError("The appointment is outside the artist working hours.");
    }
    if (await db.collection("artist_blocked_dates").findOne({ artist_id: artist, start_at: { $lt: end }, end_at: { $gt: start } }, { session })) {
      throw appointmentError("The artist has a blocked period at that time.");
    }
    if (await db.collection("bookings").findOne({
      id: { $ne: before.id }, assigned_artist_id: artist, status: "confirmed", scheduled_start_at: { $lt: end }, scheduled_end_at: { $gt: start },
    }, { session })) throw new CmsError("23P01", "The artist already has a confirmed appointment at that time.", 409);
  }
  await db.collection("bookings").updateOne({ id: before.id }, { $set: {
    status: values.status, assigned_artist_id: values.assigned_artist_id, event_date: values.event_date,
    scheduled_start_at: start, scheduled_end_at: end, final_amount_inr: values.final_amount_inr, admin_notes: values.admin_notes,
    status_reason: values.reason, updated_at: versionAfter(before.updated_at),
  } }, { session });
  if (values.status !== status) await db.collection("booking_status_history").insertOne(record({
    booking_id: before.id, previous_status: status, new_status: values.status, changed_by: admin, reason: values.reason,
  }), { session });
  await audit(db, admin, "bookings", "updated", before.id, session);
  return null;
}

export async function bookingSettings(db: Db, session: ClientSession, input: unknown) {
  const args = z.object({ p_expected: z.iso.datetime(), p_values: jsonObject }).parse(input);
  const raw = args.p_values;
  const values = bookingSettingsInput.parse(asForm({ ...raw, event_types: Array.isArray(raw.event_types) ? raw.event_types.join("\n") : raw.event_types }));
  const settings = await siteSettings(db, session);
  if (settings.updated_at !== args.p_expected) throw stale();
  await db.collection("site_settings").updateOne({ id: settingsId }, { $set: {
    booking_timezone: values.timezone, booking_event_types: values.event_types, contact_map_url: values.map_url,
    customer_retention_days: values.retention_days, customer_privacy_notice: values.privacy_notice, updated_at: versionAfter(settings.updated_at),
  } }, { session });
  return null;
}

export async function availability(db: Db, session: ClientSession, input: unknown) {
  const args = z.object({ p_kind: z.enum(["hours", "block"]), p_id: z.uuid().optional(), p_expected: z.iso.datetime().optional(),
    p_values: jsonObject, p_remove: z.boolean().optional() }).parse(input);
  const collection = db.collection(args.p_kind === "hours" ? "artist_availability" : "artist_blocked_dates");
  const previous = args.p_id ? await collection.findOne({ id: args.p_id }, { session }) : null;
  if (args.p_id && (!previous || previous.updated_at !== args.p_expected)) throw stale();
  if (args.p_remove) {
    if (!previous) throw stale();
    await collection.deleteOne({ id: previous.id }, { session });
    return previous.id;
  }
  let fields: Document;
  if (args.p_kind === "hours") {
    const { working_start, working_end, ...values } = availabilityHours.parse(asForm(args.p_values));
    fields = { ...values, start_time: working_start, end_time: working_end };
  } else {
    const values = availabilityBlock.parse(asForm(args.p_values));
    const zone = (await siteSettings(db, session)).booking_timezone;
    const start_at = appointmentInstant(values.start_local, zone);
    const end_at = appointmentInstant(values.end_local, zone);
    fields = { artist_id: values.artist_id, start_at, end_at, reason: values.reason };
    const conflict = await db.collection("bookings").findOne({ assigned_artist_id: values.artist_id, status: "confirmed",
      scheduled_start_at: { $lt: end_at }, scheduled_end_at: { $gt: start_at } }, { session });
    if (conflict) throw appointmentError("Resolve confirmed appointments before blocking this time.");
  }
  if (!await db.collection("artists").findOne({ id: fields.artist_id, archived_at: null }, { session })) throw appointmentError("Select an active artist.");
  if (previous) {
    await collection.updateOne({ id: previous.id }, { $set: { ...fields, updated_at: versionAfter(previous.updated_at) } }, { session });
    return previous.id;
  }
  const created = record(fields);
  await collection.insertOne(created, { session });
  return created.id;
}

async function openBatch(db: Db, session: ClientSession, course: string, id: string) {
  const batch = await db.collection("course_batches").findOne({ id, course_id: course, ...published, admission_status: "open" }, { session });
  if (!batch || (batch.end_date ?? batch.start_date) < bookingToday((await siteSettings(db, session)).booking_timezone)) throw invalid("This batch is unavailable for enquiries.");
  const occupied = await db.collection("course_admissions").countDocuments({ batch_id: id }, { session });
  if (batch.capacity != null && occupied >= batch.capacity) throw new CmsError("23514", "This batch has no seats left.");
  return batch;
}

export async function courseAdmission(db: Db, session: ClientSession, actor: string, input: unknown) {
  const a = z.object({ p_id: z.uuid(), p_expected: z.iso.datetime(), p_status: z.enum(["new","contacted","interested","admission_confirmed","not_interested","closed","in_progress","resolved"]),
    p_batch: z.uuid().optional(), p_notes: z.string().max(4000).optional() }).parse(input);
  const item = await db.collection("enquiries").findOne({ id: a.p_id }, { session });
  if (!item?.course_id || item.updated_at !== a.p_expected) throw stale();
  const admissions = db.collection("course_admissions");
  await admissions.deleteOne({ enquiry_id: item.id }, { session });
  if (a.p_status === "admission_confirmed") {
    if (!a.p_batch || !await db.collection("courses").findOne({ id: item.course_id, ...published }, { session })) {
      throw new CmsError("23514", "Publish the course before confirming admissions.");
    }
    await openBatch(db, session, item.course_id, a.p_batch);
    await admissions.insertOne(record({ course_id: item.course_id, batch_id: a.p_batch, enquiry_id: item.id, confirmed_by: actor }), { session });
  }
  await db.collection("enquiries").updateOne({ id: a.p_id }, { $set: {
    status: a.p_status, batch_id: a.p_batch ?? null, admin_notes: a.p_notes ?? null, updated_at: versionAfter(item.updated_at),
  } }, { session });
  return null;
}

export async function bookingList(db: Db, input: unknown) {
  const { p_filters: filters } = z.object({ p_filters: z.object({
    q: z.string().max(100).optional(), service: z.uuid().optional(), artist: z.uuid().optional(), status: z.string().optional(),
    from_date: z.iso.date().optional(), to_date: z.iso.date().optional(), sort: z.enum(["event","name"]).optional(),
    page: z.number().int().min(1).max(10000).optional(),
  }) }).parse(input);
  const where: Filter<Document> = {};
  if (filters.status) where.status = filters.status;
  if (filters.artist) where.assigned_artist_id = filters.artist;
  if (filters.q) {
    const query = new RegExp(escapeRegex(filters.q), "i");
    where.$or = [{ booking_reference: query }, { customer_name: query }, { customer_phone: query }];
  }
  if (filters.from_date || filters.to_date) where.event_date = {
    ...(filters.from_date ? { $gte: filters.from_date } : {}), ...(filters.to_date ? { $lte: filters.to_date } : {}),
  };
  if (filters.service) where.id = { $in: await db.collection("booking_services").distinct("booking_id", { service_id: filters.service }) };
  const collection = db.collection("bookings");
  const sort = filters.sort === "event" ? "event_date" : filters.sort === "name" ? "customer_name" : "created_at";
  const [items, count, ...stats] = await Promise.all([
    collection.find(where, { projection: rowProjection }).sort(sort, sort === "created_at" ? -1 : 1).skip(((filters.page ?? 1) - 1) * 15).limit(15).toArray(),
    collection.countDocuments(where), collection.countDocuments(), collection.countDocuments({ status: "pending" }),
    collection.countDocuments({ status: "confirmed" }), collection.countDocuments({ status: "confirmed", scheduled_start_at: { $gte: timestamp() } }),
    collection.countDocuments({ status: "completed" }), collection.countDocuments({ status: "cancelled" }),
  ]);
  const rows = await Promise.all(items.map(async item => {
    const [artist, services] = await Promise.all([
      db.collection("artists").findOne({ id: item.assigned_artist_id }),
      db.collection("booking_services").distinct("service_name", { booking_id: item.id }),
    ]);
    return { id: item.id, booking_reference: item.booking_reference, customer_name: item.customer_name, status: item.status,
      event_date: item.event_date, created_at: item.created_at, assigned_artist: artist?.title ?? null, services };
  }));
  return { rows, count, stats: Object.fromEntries(["total","pending","confirmed","upcoming","completed","cancelled"].map((key,index) => [key,stats[index]])) };
}

export async function bookingCalendar(db: Db, input: unknown) {
  const a = z.object({ p_from: z.iso.date(), p_until: z.iso.date(), p_artist: z.uuid().optional(), p_status: z.string().optional() }).parse(input);
  const zone = (await siteSettings(db)).booking_timezone;
  const start = appointmentInstant(a.p_from + "T00:00", zone);
  const end = appointmentInstant(a.p_until + "T00:00", zone);
  if (Date.parse(end) - Date.parse(start) > 62 * 86_400_000 || end <= start) throw invalid("Invalid calendar range.");
  const filter = { ...(a.p_artist ? { assigned_artist_id: a.p_artist } : {}), ...(a.p_status ? { status: a.p_status } : {}) };
  const [appointments, unscheduled, blocks, artists] = await Promise.all([
    db.collection("bookings").find({ ...filter, scheduled_start_at: { $gte: start, $lt: end }, status: a.p_status ?? "confirmed" }).sort("scheduled_start_at").limit(1000).toArray(),
    db.collection("bookings").find({ ...filter, scheduled_start_at: null, event_date: { $gte: a.p_from, $lt: a.p_until } }).sort("event_date").limit(1000).toArray(),
    db.collection("artist_blocked_dates").find({ ...(a.p_artist ? { artist_id: a.p_artist } : {}), start_at: { $lt: end }, end_at: { $gt: start } }).limit(1000).toArray(),
    db.collection("artists").find({}).limit(1000).toArray(),
  ]);
  const names = new Map(artists.map(item => [item.id, item.title]));
  const hit = (item: Document) => ({ id: item.id, booking_reference: item.booking_reference, status: item.status, event_date: item.event_date,
    scheduled_start_at: item.scheduled_start_at, scheduled_end_at: item.scheduled_end_at, artist: names.get(item.assigned_artist_id) ?? null });
  return { appointments: appointments.map(hit), unscheduled: unscheduled.map(hit),
    blocks: blocks.map(item => ({ id: item.id, start_at: item.start_at, end_at: item.end_at, reason: item.reason, artist: names.get(item.artist_id) ?? "Artist" })) };
}
