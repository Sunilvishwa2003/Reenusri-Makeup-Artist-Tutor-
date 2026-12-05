import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { finished } from "node:stream/promises";
import { Readable } from "node:stream";
import { GridFSBucket, type Db, type Document } from "mongodb";
import sharp from "sharp";
import { z } from "zod";
import { connectDatabase, databaseConfig, initializeDatabase, record } from "../backend/database";
import { mediaPolicy } from "../backend/media-config";
import { mediaReferences } from "../src/lib/cms/media-references";
import { cmsModules, getModuleFields } from "../src/lib/cms/modules";
import { readCmsField } from "../src/lib/validation/cms";

const version = "reenusri-demo-v2";
const id = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const owner = id(90000);
const names = [
  "Classic bridal", "South Indian bridal", "Engagement glow", "Reception glamour", "HD bridal",
  "Airbrush bridal", "Soft party", "Evening party", "Editorial photoshoot", "Corporate camera",
  "Natural ceremony", "Hairstyling", "Saree draping", "Mature skin makeup", "Bridal trial",
];
const courses = [
  "Beginner makeup essentials", "Professional makeup foundation", "South Indian bridal masterclass",
  "Advanced HD techniques", "Airbrush fundamentals", "Engagement makeup workshop",
  "Reception styling intensive", "Saree draping studio", "Bridal hairstyling lab",
  "Editorial makeup workshop", "Colour theory for artists", "Skin preparation clinic",
  "Portfolio building practice", "Client consultation skills", "Professional bridal programme",
];
const sources = [
  "public/images/home-bridal.webp", "public/images/home-editorial.webp",
  "public/images/bridal-style-study.webp", "public/images/makeup-still-life.webp",
  "public/images/artist-portrait-placeholder.webp",
];
const tables = [
  "booking_status_history", "booking_services", "bookings", "enquiries", "artist_availability",
  "artist_blocked_dates", "course_topics", "course_modules", "course_batches", "course_artists",
  "artist_services", "gallery", "service_packages", "testimonials", "faqs", "courses",
  "services", "artists", "categories",
] as const;
const assetPath = (n: number) => `${owner}/${id(90000 + n)}.webp`;
const publication = (n: number) => ({ publication_status: n % 5 === 0 ? "draft" : "published", archived_at: null, display_order: n * 10 });
const demo = { demo_content: true, demo_version: version };
const counts = new Map<string, number>();

function validate(table: string, fields: Document) {
  const module = Object.values(cmsModules).find(item => item.table === table);
  if (!module) return;
  for (const field of getModuleFields(module)) {
    if (field.name.startsWith("_")) continue;
    if (!(field.name in fields)) {
      if (field.required) throw new Error(`Missing ${table}.${field.name}`);
      continue;
    }
    const form = new FormData();
    const value = fields[field.name];
    if (field.kind === "lines") for (const line of value ?? []) form.append(field.name, line);
    else if (value !== null && value !== undefined && field.kind !== "toggle") form.set(field.name, String(value));
    else if (value === true) form.set(field.name, "on");
    if (!readCmsField(field, form).success) throw new Error(`Invalid ${table}.${field.name}`);
  }
}

async function put(db: Db, table: string, key: string, fields: Document, dry: boolean) {
  validate(table, fields);
  const existing = await db.collection(table).findOne({ _demo_key: key, demo_version: version });
  if (existing) return;
  if (await db.collection(table).findOne({ id: fields.id })) throw new Error(`Seed ID collision in ${table}: ${key}`);
  if (!dry) await db.collection(table).insertOne(record({ ...fields, ...demo, _demo_key: key }));
  counts.set(table, (counts.get(table) ?? 0) + 1);
}

async function image(db: Db, n: number, dry: boolean) {
  const path = assetPath(n);
  const existing = await db.collection("media_assets").findOne({ path });
  if (existing) {
    if (existing.demo_version !== version || existing.demo_content !== true) throw new Error(`Seed media path is owned by another record: ${path}`);
    return;
  }
  if (dry) { counts.set("media_assets", (counts.get("media_assets") ?? 0) + 1); return; }
  const source = readFileSync(sources[(n - 1) % sources.length]);
  const label = names[(n - 1) % names.length];
  const overlay = Buffer.from(`<svg width="900" height="1125"><rect x="0" y="990" width="900" height="135" fill="#261821" fill-opacity=".78"/><text x="38" y="1040" fill="white" font-size="29" font-family="Arial">DEMONSTRATION · ${label}</text><text x="38" y="1084" fill="white" font-size="20" font-family="Arial">Concept image · not client work</text></svg>`);
  const buffer = await sharp(source).resize(900, 1125, { fit: "cover", position: sharp.strategy.attention })
    .modulate({ brightness: 0.9 + (n % 5) * 0.025, saturation: 0.85 + (n % 7) * 0.04 })
    .composite([{ input: overlay }]).webp({ quality: 82 }).toBuffer();
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  const filename = `cms-media/${path}`;
  if (!await db.collection("cms_files.files").findOne({ filename })) {
    await finished(Readable.from([buffer]).pipe(bucket.openUploadStream(filename, { metadata: { contentType: "image/webp" } })));
  }
  await put(db, "media_assets", `image-${n}`, {
    id: id(91000 + n), path, provider: "gridfs", title: `Demo ${label} study ${n}`,
    alt_text: `Demonstration ${label.toLowerCase()} concept image; not client work`,
    mime_type: "image/webp", size_bytes: buffer.length, width: 900, height: 1125,
    lifecycle_status: "active",
  }, false);
}

function future(months: number) {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 15)).toISOString().slice(0, 10);
}
function past(months: number) {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, 15)).toISOString().slice(0, 10);
}

async function seed(db: Db, count: number, dry: boolean) {
  const mediaCount = Math.max(50, count * 3 + 5);
  for (let n = 1; n <= mediaCount; n++) await image(db, n, dry);
  for (let n = 1; n <= count; n++) {
    const label = names[(n - 1) % names.length];
    const title = n <= names.length ? label : `${label} ${n}`;
    const courseTitle = n <= courses.length ? courses[n - 1] : `${courses[(n - 1) % courses.length]} ${n}`;
    const suffix = String(n).padStart(2, "0");
    const status = publication(n);
    const imagePath = assetPath(n);
    await put(db, "categories", `service-category-${n}`, { id: id(1000 + n), title: `Demo ${title}`, slug: `demo-service-category-${suffix}`, kind: "service", description: `Demonstration category for ${title.toLowerCase()} services.`, image_path: imagePath, ...status }, dry);
    await put(db, "categories", `gallery-category-${n}`, { id: id(2000 + n), title: `Demo ${title} looks`, slug: `demo-gallery-category-${suffix}`, kind: "gallery", description: "Fictional portfolio grouping for layout review.", image_path: imagePath, ...status }, dry);
    await put(db, "artists", `artist-${n}`, { id: id(3000 + n), title: `Demo artist ${suffix} (fictional)`, slug: `demo-artist-${suffix}`, professional_title: "Fictional makeup educator", biography: `Demonstration profile specialising in ${title.toLowerCase()}. This person is fictional.`, experience: "Demonstration profile; experience is not verified.", specializations: [label, "Bridal makeup"], certifications: [], achievements: [], profile_path: assetPath(15 + n), is_featured: n <= 3, ...status }, dry);
    await put(db, "services", `service-${n}`, { id: id(4000 + n), title: `Demo ${title}`, slug: `demo-service-${suffix}`, category_id: id(1000 + n), short_description: `Illustrative ${title.toLowerCase()} service for a Tamil Nadu studio.`, description: `Demonstration offering only. Includes a sample consultation, skin preparation, and ${title.toLowerCase()} finish. Price and inclusions require client approval.`, cover_path: imagePath, inclusions: ["Sample consultation", "Skin preparation", "Makeup finish"], price_type: "from", price_inr: 3500 + n * 1250, duration_minutes: 60 + n * 15, seo_title: `Demo ${title} | Reenusri`, seo_description: `Demonstration ${title.toLowerCase()} service. Details and pricing are illustrative.`, is_featured: n <= 3, is_bookable: n % 5 !== 0, ...status }, dry);
    await put(db, "artist_services", `artist-service-${n}`, { id: id(5000 + n), artist_id: id(3000 + n), service_id: id(4000 + n) }, dry);
    await put(db, "courses", `course-${n}`, { id: id(6000 + n), title: `Demo ${courseTitle}`, slug: `demo-course-${suffix}`, image_path: assetPath(30 + n), banner_path: assetPath(30 + n), short_description: `Illustrative training in ${courseTitle.toLowerCase()}.`, description: "Demonstration course only. Curriculum, fee and dates require client approval.", level: n % 3 === 0 ? "advanced" : n % 2 === 0 ? "intermediate" : "beginner", training_mode: n % 4 === 0 ? "hybrid" : "offline", duration_value: 2 + n, duration_unit: "days", price_type: "from", price_inr: 4500 + n * 1800, eligibility: "Demonstration eligibility: interest in makeup artistry.", requirements: ["Practice kit", "Notebook"], learning_outcomes: [label, "Client consultation", "Hygiene practice"], certification: "No certification is promised; demonstration content only.", seo_title: `Demo ${courseTitle} | Reenusri Academy`, seo_description: `Illustrative ${courseTitle.toLowerCase()} course for local review.`, is_featured: n <= 3, accepts_enquiries: n % 5 !== 0, syllabus_revision: 0, ...status }, dry);
    await put(db, "course_artists", `course-artist-${n}`, { id: id(7000 + n), course_id: id(6000 + n), artist_id: id(3000 + n), is_primary: true }, dry);
    const batchStatus = n % 5 === 0 ? "completed" : n % 4 === 0 ? "in_progress" : n % 3 === 0 ? "upcoming" : "open";
    await put(db, "course_batches", `batch-${n}`, { id: id(8000 + n), course_id: id(6000 + n), title: `Demo ${courseTitle} batch ${suffix}`, start_date: batchStatus === "completed" ? past(2) : batchStatus === "in_progress" ? past(1) : future(n % 4 + 1), end_date: batchStatus === "completed" ? past(1) : future(n % 4 + 2), schedule: "Illustrative weekday practice, 10:00–16:00 IST.", training_mode: "offline", training_location: "Demonstration venue, Tamil Nadu", capacity: 6 + n, admission_status: batchStatus, ...status }, dry);
    await put(db, "course_modules", `module-${n}`, { id: id(9000 + n), course_id: id(6000 + n), title: `Demo ${label} practice`, description: "Illustrative technique and supervised practice.", ...status }, dry);
    await put(db, "course_topics", `topic-${n}`, { id: id(10000 + n), module_id: id(9000 + n), title: `Demo ${label} foundations`, description: "Sample lesson, subject to academy approval.", display_order: 10 }, dry);
    await put(db, "service_packages", `package-${n}`, { id: id(11000 + n), service_id: id(4000 + n), title: `Demo ${title} package`, cover_path: imagePath, description: "Illustrative package only; price and inclusions require approval.", inclusions: ["Sample consultation", "Sample finish"], price_type: "from", price_inr: 5000 + n * 1400, duration_minutes: 90 + n * 15, ...status }, dry);
    await put(db, "testimonials", `testimonial-${n}`, { id: id(12000 + n), title: `Fictional reviewer ${suffix}`, quote: `Fictional demonstration review ${suffix} for the ${title.toLowerCase()} layout. This is not a real client endorsement.`, rating: 4 + n % 2, context: "Fictional demonstration only", course_id: id(6000 + n), image_path: assetPath(15 + n), is_approved: false, is_featured: false, publication_status: "draft", archived_at: null, display_order: n * 10 }, dry);
    await put(db, "faqs", `faq-${n}`, { id: id(13000 + n), title: `What is included in demo ${title.toLowerCase()}?`, answer: "This is an illustrative listing. Confirm the actual inclusions, availability and price with the studio before publication.", service_id: id(4000 + n), category_id: id(1000 + n), course_id: null, is_academy: false, ...status }, dry);
    await put(db, "artist_availability", `availability-${n}`, { id: id(14000 + n), artist_id: id(3000 + n), day_of_week: n % 7, start_time: "10:00", end_time: "17:00", effective_from: null, effective_until: null, is_available: true }, dry);
    await put(db, "artist_blocked_dates", `blocked-date-${n}`, { id: id(14500 + n), artist_id: id(3000 + n), start_at: `${future(n % 4 + 1)}T10:00:00.000Z`, end_at: `${future(n % 4 + 1)}T11:00:00.000Z`, reason: "Demonstration unavailability" }, dry);
    const bookingStatus = n % 4 === 1 ? "confirmed" : n % 4 === 2 ? "completed" : n % 4 === 3 ? "cancelled" : "pending";
    const eventDate = bookingStatus === "completed" ? past(1) : future(n % 4 + 1);
    const scheduled = bookingStatus === "confirmed" || bookingStatus === "completed";
    await put(db, "bookings", `booking-${n}`, { id: id(15000 + n), booking_reference: `DEMO-BOOK-${suffix}`, customer_name: `Fictional booking ${suffix}`, customer_email: `booking${suffix}@example.invalid`, customer_phone: `+9190000${String(n).padStart(5, "0")}`, event_date: eventDate, event_type: n % 2 ? "Wedding" : "Reception", event_location: "Demonstration venue, Tamil Nadu", number_of_people: 1, customer_requirements: "Fictional request for administrator training.", preferred_artist_id: id(3000 + n), assigned_artist_id: scheduled ? id(3000 + n) : null, scheduled_start_at: scheduled ? `${eventDate}T04:30:00.000Z` : null, scheduled_end_at: scheduled ? `${eventDate}T10:30:00.000Z` : null, estimated_amount_inr: 3500 + n * 1250, final_amount_inr: bookingStatus === "completed" ? 3500 + n * 1250 : null, admin_notes: "Demonstration record only", status: bookingStatus, status_reason: bookingStatus === "cancelled" ? "Demonstration cancellation" : null, booking_source: "other", enquiry_id: null, privacy_consent_at: new Date().toISOString() }, dry);
    await put(db, "booking_services", `booking-service-${n}`, { id: id(16000 + n), booking_id: id(15000 + n), service_id: id(4000 + n), service_name: `Demo ${title}`, price_inr: 3500 + n * 1250, price_type: "from", duration_minutes: 60 + n * 15 }, dry);
    await put(db, "booking_status_history", `booking-history-${n}`, { id: id(17000 + n), booking_id: id(15000 + n), previous_status: null, new_status: "pending", changed_by: null, reason: "Demonstration seed" }, dry);
    if (bookingStatus !== "pending") await put(db, "booking_status_history", `booking-transition-${n}`, { id: id(17500 + n), booking_id: id(15000 + n), previous_status: "pending", new_status: bookingStatus === "completed" ? "confirmed" : bookingStatus, changed_by: null, reason: "Demonstration workflow" }, dry);
    if (bookingStatus === "completed") await put(db, "booking_status_history", `booking-completion-${n}`, { id: id(17600 + n), booking_id: id(15000 + n), previous_status: "confirmed", new_status: "completed", changed_by: null, reason: "Demonstration workflow" }, dry);
    for (const type of ["general", "course"] as const) await put(db, "enquiries", `${type}-enquiry-${n}`, { id: id((type === "general" ? 18000 : 19000) + n), reference: `DEMO-${type.toUpperCase()}-${suffix}`, enquiry_type: type, customer_name: `Fictional ${type} enquiry ${suffix}`, customer_email: `${type}${suffix}@example.invalid`, customer_phone: `+9191000${String(n).padStart(5, "0")}`, subject: type === "general" ? `Demo ${title} query` : null, message: "Fictional enquiry for administrator training.", service_id: type === "general" ? id(4000 + n) : null, course_id: type === "course" ? id(6000 + n) : null, batch_id: type === "course" ? id(8000 + n) : null, status: n % 3 === 0 ? "resolved" : n % 2 === 0 ? "contacted" : "new", admin_notes: "Demonstration record only", privacy_consent_at: new Date().toISOString() }, dry);
  }
  for (let n = 1; n <= Math.max(30, count * 2); n++) {
    const linked = (n - 1) % count + 1;
    await put(db, "gallery", `gallery-${n}`, { id: id(20000 + n), title: `Demo ${names[(linked - 1) % names.length]} concept ${n}`, slug: `demo-gallery-${String(n).padStart(3, "0")}`, media_path: assetPath(n), thumbnail_path: null, media_type: "image", alt_text: `Demonstration makeup concept ${n}; not client work`, description: "Fictional portfolio study; no client or model claim.", category_id: id(2000 + linked), service_id: id(4000 + linked), artist_id: id(3000 + linked), course_id: id(6000 + linked), is_featured: n <= 3, ...publication(n) }, dry);
  }
}

const serviceCopy = [
  ["Tamil bridal makeup", "A luminous finish designed around temple jewellery, silk and a traditional wedding palette.", "Skin preparation, complexion matching, eye definition, lip finish, setting"],
  ["South Indian bridal makeup", "A balanced bridal look for warm ceremonies, rich fabrics and detailed jewellery.", "Consultation, long-wear base, eye makeup, lip colour, setting"],
  ["Engagement makeup", "Soft definition and a fresh complexion for an intimate celebration.", "Skin preparation, complexion, eye makeup, lip finish"],
  ["Reception makeup", "An evening-ready look with refined definition and comfortable wear.", "Consultation, complexion, eye detail, lip finish, setting"],
  ["HD bridal makeup", "Camera-conscious complexion work with natural texture and carefully blended colour.", "Skin assessment, HD complexion, eye makeup, lip finish, setting"],
  ["Airbrush bridal makeup", "A lightweight, even complexion concept with a polished bridal finish.", "Skin preparation, airbrush base, eye makeup, lip finish"],
  ["Party makeup", "A versatile celebration look tailored to outfit, lighting and personal preference.", "Consultation, complexion, eyes, lips"],
  ["Evening event makeup", "Defined eyes and softly sculpted skin for an evening event.", "Skin preparation, complexion, eye detail, lip finish"],
  ["Editorial makeup", "Creative colour and texture studies planned for a camera-led brief.", "Moodboard review, complexion, creative detail, touch-ups"],
  ["Photoshoot makeup", "A clean, adaptable look built for portrait lighting and outfit changes.", "Brief review, complexion, eye makeup, on-set touch-ups"],
  ["Natural ceremony makeup", "A light finish that keeps skin texture visible and features softly defined.", "Skin preparation, light complexion, eyes, lips"],
  ["Bridal hairstyling", "A structured hairstyle concept to complement jewellery and veil placement.", "Hair consultation, preparation, styling, pinning"],
  ["Saree draping", "A neat drape concept shaped around fabric, movement and the occasion.", "Fabric review, pleating, draping, pinning"],
  ["Mature skin makeup", "Thoughtful preparation and flexible coverage for a comfortable finish.", "Skin assessment, preparation, complexion, eyes, lips"],
  ["Bridal makeup trial", "A collaborative session to test colour, finish and wear before an event.", "Consultation, look trial, photographs, notes"],
] as const;

async function upgrade(db: Db, count: number, dry: boolean) {
  const changed = new Map<string, number>();
  const update = async (table: string, key: string, fields: Document) => {
    const filter = { _demo_key: key, demo_version: version, demo_content: true };
    const current = await db.collection(table).findOne(filter);
    if (!current) throw new Error(`Missing seeded ${table}/${key}; run seed first.`);
    if (Object.entries(fields).every(([name, value]) => JSON.stringify(current[name]) === JSON.stringify(value))) return;
    if (!dry) await db.collection(table).updateOne(filter, { $set: { ...fields, updated_at: new Date().toISOString() } });
    changed.set(table, (changed.get(table) ?? 0) + 1);
  };
  for (let n = 1; n <= count; n++) {
    const [title, summary, inclusionText] = serviceCopy[(n - 1) % serviceCopy.length];
    const inclusions = inclusionText.split(", ");
    const course = courses[(n - 1) % courses.length];
    const suffix = String(n).padStart(2, "0");
    const draft = { publication_status: "draft" };
    await update("categories", `service-category-${n}`, { title: `${title} concepts`, description: `Illustrative ${title.toLowerCase()} category for content review.`, ...draft });
    await update("categories", `gallery-category-${n}`, { title: `${title} studies`, description: `Generated visual studies exploring ${title.toLowerCase()}; no client work is shown.`, ...draft });
    await update("artists", `artist-${n}`, { title: `Fictional artist profile ${suffix}`, professional_title: `${title} concept specialist (fictional)`, biography: `Illustrative artist profile for the ${title.toLowerCase()} experience. Identity, experience and credentials require client approval.`, specializations: [title, "Beauty education"], is_featured: false, ...draft });
    await update("services", `service-${n}`, { title: `Demo ${title}`, short_description: summary, description: `${summary} This is an illustrative service concept. Scope, availability, timing and price must be confirmed by the client before publication.`, inclusions, seo_title: `${title} concept | Reenusri`, seo_description: `${summary} Illustrative content awaiting client approval.`, is_featured: false, is_bookable: false, ...draft });
    await update("courses", `course-${n}`, { title: `Demo ${course}`, short_description: `A practical introduction to ${course.toLowerCase()} with guided technique studies.`, description: `This illustrative course combines demonstrations, supervised practice and a review of hygiene and client consultation. Curriculum, fees, dates and credentials require academy approval.`, eligibility: "Suitable for learners interested in makeup artistry; entry requirements await confirmation.", requirements: ["Practice notebook", "Personal practice kit subject to academy guidance"], learning_outcomes: ["Plan a look from a client brief", `Practice ${title.toLowerCase()} techniques`, "Apply hygiene and tool care principles"], seo_title: `${course} concept | Reenusri Academy`, seo_description: `Illustrative ${course.toLowerCase()} course with practical learning outcomes.`, is_featured: false, accepts_enquiries: false, ...draft });
    await update("course_batches", `batch-${n}`, { title: `Demo ${course} practice batch`, schedule: "Illustrative schedule; dates and times await academy approval.", training_location: "Venue to be confirmed", ...draft });
    await update("course_modules", `module-${n}`, { title: `${title}: preparation and technique`, description: `Demonstration, tool selection and supervised ${title.toLowerCase()} practice.`, ...draft });
    await update("course_topics", `topic-${n}`, { title: `${title}: guided application`, description: `Prepare the work area, practise the technique and review the finish under different lighting.` });
    await update("service_packages", `package-${n}`, { title: `Demo ${title} package`, description: `${summary} Illustrative package; included services and price require client approval.`, inclusions, ...draft });
    await update("faqs", `faq-${n}`, { title: `How should I prepare for a ${title.toLowerCase()} consultation?`, answer: `Bring references for your outfit, preferred finish and event schedule. The consultation process and availability shown here are illustrative and require studio confirmation.`, ...draft });
    await update("booking_services", `booking-service-${n}`, { service_name: `Demo ${title}` });
    for (const type of ["general", "course"] as const) await update("enquiries", `${type}-enquiry-${n}`, { subject: type === "general" ? `Question about ${title.toLowerCase()}` : null, message: type === "general" ? `Fictional staging enquiry asking about the ${title.toLowerCase()} concept and a possible consultation.` : `Fictional staging enquiry asking about the ${course.toLowerCase()} curriculum and schedule.` });
  }
  for (let n = 1; n <= Math.max(30, count * 2); n++) {
    const [title, summary] = serviceCopy[(n - 1) % serviceCopy.length];
    await update("gallery", `gallery-${n}`, { title: `Demo ${title} study ${String(n).padStart(2, "0")}`, alt_text: `Generated ${title.toLowerCase()} concept study; not client work`, description: `${summary} Generated demonstration visual, not a completed client look.`, publication_status: "draft", is_featured: false });
  }
  for (const [table, total] of changed) console.log(`${table}: ${total} ${dry ? "planned updates" : "updated"}`);
  if (!changed.size) console.log("Demo content already current.");
}

const relationships = [
    ["categories", "services", "category_id"], ["categories", "gallery", "category_id"], ["categories", "faqs", "category_id"],
    ["artists", "bookings", "preferred_artist_id"], ["artists", "bookings", "assigned_artist_id"], ["artists", "gallery", "artist_id"],
    ["artists", "artist_services", "artist_id"], ["artists", "course_artists", "artist_id"],
    ["artists", "artist_availability", "artist_id"], ["artists", "artist_blocked_dates", "artist_id"],
    ["services", "booking_services", "service_id"], ["services", "enquiries", "service_id"],
    ["services", "gallery", "service_id"], ["services", "service_packages", "service_id"],
    ["services", "artist_services", "service_id"], ["services", "faqs", "service_id"],
    ["courses", "enquiries", "course_id"], ["courses", "gallery", "course_id"], ["courses", "course_batches", "course_id"],
    ["courses", "course_artists", "course_id"], ["courses", "course_modules", "course_id"],
    ["courses", "testimonials", "course_id"], ["courses", "faqs", "course_id"],
    ["course_batches", "enquiries", "batch_id"], ["course_batches", "course_admissions", "batch_id"],
    ["course_modules", "course_topics", "module_id"], ["bookings", "notification_consents", "booking_id"],
    ["enquiries", "notification_consents", "enquiry_id"],
    ["services", "homepage_sections", "featured_ids"], ["artists", "homepage_sections", "featured_ids"],
    ["courses", "homepage_sections", "featured_ids"], ["gallery", "homepage_sections", "featured_ids"],
    ["testimonials", "homepage_sections", "featured_ids"],
  ] as const;

async function reset(db: Db) {
  for (const [parent, child, field] of relationships) {
    const ids = await db.collection(parent).distinct("id", { demo_version: version, demo_content: true });
    if (ids.length && await db.collection(child).findOne({ demo_version: { $ne: version }, [field]: { $in: ids } })) {
      throw new Error(`Reset refused: a non-seed ${child} record references seeded ${parent}.`);
    }
  }
  for (const table of tables) {
    const result = await db.collection(table).deleteMany({ demo_version: version, demo_content: true });
    counts.set(table, result.deletedCount);
  }
  const assets = await db.collection("media_assets").find({ demo_version: version, demo_content: true }).toArray();
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  for (const asset of assets) {
    const references = await Promise.all(mediaReferences.map(([table, field]) => db.collection(table).countDocuments({ [field]: asset.path }, { limit: 1 })));
    if (references.some(Boolean)) continue;
    const file = await db.collection("cms_files.files").findOne({ filename: `cms-media/${asset.path}` });
    if (file) await bucket.delete(file._id);
    await db.collection("media_assets").deleteOne({ _id: asset._id });
    counts.set("media_assets", (counts.get("media_assets") ?? 0) + 1);
  }
}

async function verify(db: Db, count: number) {
  const targets: Record<string, number> = { categories: count * 2, gallery: Math.max(30, count * 2), media_assets: Math.max(50, count * 3 + 5), enquiries: count * 2 };
  for (const table of tables) if (!(table in targets)) targets[table] = count;
  let valid = true;
  for (const [table, minimum] of Object.entries(targets)) {
    const actual = await db.collection(table).countDocuments({ demo_version: version, demo_content: true });
    console.log(`${table}: ${actual} demo records (target ${minimum})`);
    if (actual < minimum) valid = false;
  }
  const missingFiles = await db.collection("media_assets").find({ demo_version: version, demo_content: true }).toArray();
  for (const asset of missingFiles) if (!await db.collection("cms_files.files").findOne({ filename: `cms-media/${asset.path}` })) { console.error(`Missing GridFS file for ${asset.path}`); valid = false; }
  for (const [table, field] of mediaReferences) for (const row of await db.collection(table).find({ demo_version: version, demo_content: true, [field]: { $ne: null } }).toArray()) {
    if (!await db.collection("media_assets").findOne({ path: row[field] })) { console.error(`Broken ${table}.${field}`); valid = false; }
  }
  for (const [parent, table, field] of relationships) for (const row of await db.collection(table).find({ demo_version: version, demo_content: true }).toArray()) {
    const references = Array.isArray(row[field]) ? row[field] : [row[field]];
    for (const reference of references) if (reference && !await db.collection(parent).findOne({ id: reference })) {
      console.error(`Broken ${table}.${field}`); valid = false;
    }
  }
  if (!valid) throw new Error("Seed verification failed.");
  console.log("Demo counts, relationships and GridFS files verified.");
}

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const config = databaseConfig();
  const host = new URL(config.uri).hostname;
  const local = config.stage === "local" && config.name === "reenusri_dev" && ["127.0.0.1", "localhost", "::1"].includes(host);
  const staging = config.stage === "staging" && config.name === "reenusri_staging" && host.endsWith(".mongodb.net") &&
    process.env.SEED_STAGING_HOST === host && process.env.SEED_STAGING_CONFIRM === config.name;
  if (!local && !staging) throw new Error("Seeding requires the loopback development database or an explicitly confirmed Atlas staging host and database.");
  if (process.env.NOTIFICATIONS_MODE !== "off") throw new Error("Set NOTIFICATIONS_MODE=off before seeding.");
  const mode = process.argv[2] ?? "seed";
  if (!["seed", "dry-run", "verify", "reset", "upgrade", "upgrade-dry-run"].includes(mode)) throw new Error("Choose seed, dry-run, verify, upgrade, upgrade-dry-run or reset.");
  if (["seed", "dry-run", "reset"].includes(mode) && mediaPolicy().provider !== "gridfs") throw new Error("Demo media seeding requires the configured GridFS provider.");
  if (staging && mode === "reset") throw new Error("Staging reset is disabled; inspect and remove demo records through a separately reviewed cleanup.");
  const count = z.coerce.number().int().min(15).max(100).parse(process.env.SEED_RECORD_COUNT ?? "15");
  const { client, db } = await connectDatabase();
  try {
    if (mode === "seed") await initializeDatabase(db);
    if (mode === "verify") await verify(db, count);
    else if (mode === "reset") await reset(db);
    else if (mode === "upgrade" || mode === "upgrade-dry-run") await upgrade(db, count, mode === "upgrade-dry-run");
    else await seed(db, count, mode === "dry-run");
    if (mode !== "verify") for (const [table, total] of counts) console.log(`${table}: ${total} ${mode === "reset" ? "removed" : mode === "dry-run" ? "planned" : "created"}`);
    if (["seed", "dry-run", "reset"].includes(mode) && counts.size === 0) console.log("No version 2 demo records changed.");
  } finally { await client.close(); }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "Demo seeding failed.");
  process.exitCode = 1;
});
