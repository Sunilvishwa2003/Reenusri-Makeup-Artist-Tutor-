import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { finished } from "node:stream/promises";
import { Readable } from "node:stream";
import { GridFSBucket, type Db, type Document } from "mongodb";
import { connectDatabase, databaseConfig, initializeDatabase, record } from "../backend/database";

const demoVersion = "reenusri-demo-v1";
const demoId = (value: number) => `10000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const owner = demoId(90);
const images = {
  bridal: `${owner}/${demoId(91)}.png`,
  editorial: `${owner}/${demoId(92)}.png`,
  academy: `${owner}/${demoId(93)}.png`,
} as const;
const samplePng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLNewAAAABJRU5ErkJggg==", "base64");

async function seed<T extends Document>(db: Db, table: string, key: string, fields: T) {
  await db.collection(table).updateOne({ _demo_key: key }, {
    $setOnInsert: record({ ...fields, _demo_key: key, demo_content: true, demo_version: demoVersion }),
  }, { upsert: true });
}

async function seedImage(db: Db, path: string, title: string, alt: string) {
  if (await db.collection("media_assets").findOne({ path })) return;
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  await finished(Readable.from([samplePng]).pipe(bucket.openUploadStream(`cms-media/${path}`, { metadata: { contentType: "image/png" } })));
  await seed(db, "media_assets", `media-${path}`, { path, title, alt_text: alt, mime_type: "image/png", size_bytes: samplePng.length, width: 1, height: 1 });
}

function blank(value: unknown) {
  return value === null || value === undefined || (typeof value === "string" && !value.trim());
}

async function seedHomepage(db: Db) {
  const samples: Record<string, Document> = {
    hero: { heading: "Demo homepage preview", description: "Sample content for local training only. Replace it with client-approved copy before publishing.", primary_cta: "Explore services", secondary_cta: "View courses" },
    artist: { heading: "Meet the artist", description: "Demo introduction for reviewing the homepage layout." },
    services: { heading: "Featured makeup services", description: "Fictional sample services are shown for local CMS training." },
    portfolio: { heading: "Portfolio preview", description: "Demo images and labels only. Publish approved work before launch." },
    courses: { heading: "Course highlights", description: "Fictional course examples for local CMS training." },
    testimonials: { heading: "Sample feedback", description: "These are fictional examples and are not client testimonials." },
    booking: { heading: "Book a consultation", description: "Demo call to action for reviewing the booking flow." },
  };
  for (const [sectionKey, fields] of Object.entries(samples)) {
    const existing = await db.collection("homepage_sections").findOne({ section_key: sectionKey });
    if (!existing) continue;
    const changes = Object.fromEntries(Object.entries(fields).filter(([key]) => blank(existing[key])));
    if (Object.keys(changes).length) await db.collection("homepage_sections").updateOne({ id: existing.id }, { $set: changes });
  }
}

async function seedBlankWebsiteSettings(db: Db) {
  const settings = await db.collection("site_settings").findOne({});
  if (!settings) return;
  const samples: Document = {
    academy_heading: "Demo academy preview",
    academy_intro: "Fictional local demo copy for reviewing the academy layout. Replace it with client-approved content before publication.",
    business_hours: "Demo availability only. Confirm real hours before publishing.",
    seo_title: "Demo website preview",
    seo_description: "Fictional local demo metadata. Replace before launch.",
  };
  const changes = Object.fromEntries(Object.entries(samples).filter(([key]) => blank(settings[key])));
  if (Object.keys(changes).length) await db.collection("site_settings").updateOne({ id: settings.id }, { $set: changes });
}

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  if (databaseConfig().stage !== "local") throw new Error("Demo data can only be seeded when MONGO_STAGE=local.");
  const { client, db } = await connectDatabase();
  try {
    await initializeDatabase(db);
    await Promise.all([
      seedImage(db, images.bridal, "Demo bridal palette", "Abstract blush pink demo image"),
      seedImage(db, images.editorial, "Demo editorial palette", "Abstract rose gold demo image"),
      seedImage(db, images.academy, "Demo academy palette", "Abstract ivory demo image"),
    ]);

    const category = demoId(1), galleryCategory = demoId(2), artist = demoId(3), service = demoId(4), course = demoId(5), batch = demoId(6);
    const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 15).toISOString().slice(0, 10);
    const published = { publication_status: "published", archived_at: null, display_order: 10 };

    await seed(db, "categories", "service-category", { id: category, title: "Demo bridal styling", slug: "demo-bridal-styling", kind: "service", description: "Fictional category for local CMS training.", image_path: images.bridal, ...published });
    await seed(db, "categories", "gallery-category", { id: galleryCategory, title: "Demo portfolio looks", slug: "demo-portfolio-looks", kind: "gallery", description: "Fictional category for local CMS training.", image_path: images.editorial, ...published });
    await seed(db, "artists", "artist", { id: artist, title: "Demo makeup artist", slug: "demo-makeup-artist", professional_title: "Fictional training profile", biography: "This fictional profile exists only to demonstrate the administrator workflow.", specializations: ["Demo bridal styling", "Demo editorial makeup"], experience: "Demo content only", certifications: [], achievements: [], profile_path: images.bridal, is_featured: true, ...published });
    await seed(db, "services", "service", { id: service, title: "Demo bridal makeup consultation", slug: "demo-bridal-makeup-consultation", category_id: category, short_description: "Fictional service card used for local CMS training.", description: "This is sample content only. Replace it with client-approved service details before publishing.", cover_path: images.bridal, inclusions: ["Demo consultation", "Sample preparation notes"], price_type: "enquire", price_inr: null, duration_minutes: 90, is_featured: true, is_bookable: true, ...published });
    await seed(db, "artist_services", "artist-service", { id: demoId(7), artist_id: artist, service_id: service });
    await seed(db, "courses", "course", { id: course, title: "Demo bridal makeup foundation course", slug: "demo-bridal-makeup-foundation-course", image_path: images.academy, short_description: "Fictional course card for local CMS training.", description: "This sample course demonstrates the academy editor. It is not an advertised programme.", level: "beginner", training_mode: "offline", duration_value: 4, duration_unit: "days", price_type: "enquire", price_inr: null, eligibility: "Demo content only", requirements: ["Sample requirement"], learning_outcomes: ["Sample learning outcome"], certification: "No certification claim. Demo content only.", is_featured: true, accepts_enquiries: true, syllabus_revision: 0, ...published });
    await seed(db, "course_artists", "course-artist", { id: demoId(8), course_id: course, artist_id: artist, is_primary: true });
    await seed(db, "course_batches", "course-batch", { id: batch, course_id: course, title: "Demo weekday batch", start_date: nextMonth, end_date: null, schedule: "Sample weekday schedule", training_mode: "offline", training_location: "Demo location only", capacity: 8, admission_status: "open", ...published });
    await seed(db, "course_modules", "course-module", { id: demoId(9), course_id: course, title: "Demo module", description: "A fictional module for editor training.", ...published });
    await seed(db, "course_topics", "course-topic", { id: demoId(10), module_id: demoId(9), title: "Demo topic", description: "Fictional sample topic.", display_order: 10 });
    await seed(db, "gallery", "gallery-look", { id: demoId(11), title: "Demo bridal look", slug: "demo-bridal-look", media_path: images.editorial, thumbnail_path: null, media_type: "image", alt_text: "Abstract rose gold demo image", description: "Fictional demo portfolio item.", category_id: galleryCategory, service_id: service, artist_id: artist, course_id: course, is_featured: true, ...published });
    await seed(db, "service_packages", "package", { id: demoId(12), title: "Demo preparation package", service_id: service, description: "Fictional package for local CMS training.", inclusions: ["Sample inclusion"], price_type: "enquire", price_inr: null, duration_minutes: 120, ...published });
    await seed(db, "testimonials", "testimonial", { id: demoId(13), title: "Sample client (fictional)", quote: "This fictional sample shows how an approved testimonial card appears. It is not a client review.", rating: 5, context: "Demo only", course_id: course, image_path: images.academy, is_approved: true, is_featured: true, ...published });
    await seed(db, "faqs", "faq", { id: demoId(14), title: "Is this content a real offering?", answer: "No. This is fictional local demo content and must be replaced before publication.", service_id: service, category_id: category, course_id: course, is_academy: true, ...published });
    await seed(db, "artist_availability", "availability", { id: demoId(15), artist_id: artist, day_of_week: 1, start_time: "09:00", end_time: "17:00", effective_from: null, effective_until: null, is_available: true });
    await seed(db, "artist_blocked_dates", "blocked-date", { id: demoId(16), artist_id: artist, start_at: `${nextMonth}T12:00:00.000Z`, end_at: `${nextMonth}T13:00:00.000Z`, reason: "Demo unavailable period" });
    await seed(db, "bookings", "booking", { id: demoId(17), booking_reference: "DEMO-BOOK-001", customer_name: "Demo booking request", customer_email: "booking@example.invalid", customer_phone: "+15555550101", event_date: nextMonth, event_type: "Wedding", event_location: "Demo location only", venue_address: null, number_of_people: 1, customer_requirements: "Fictional booking used for CMS training.", preferred_artist_id: artist, assigned_artist_id: null, preferred_start_time: null, scheduled_start_at: null, scheduled_end_at: null, final_amount_inr: null, admin_notes: "Demo record only", status: "pending", status_reason: null, source: "demo", source_enquiry_id: null, privacy_consent_at: new Date().toISOString() });
    await seed(db, "booking_services", "booking-service", { id: demoId(18), booking_id: demoId(17), service_id: service, service_name: "Demo bridal makeup consultation", duration_minutes: 90 });
    await seed(db, "enquiries", "general-enquiry", { id: demoId(19), reference: "DEMO-ENQ-001", enquiry_type: "general", customer_name: "Demo enquiry", customer_email: "enquiry@example.invalid", customer_phone: "+15555550102", subject: "Demo question", message: "Fictional enquiry used for local CMS training.", service_id: service, course_id: null, batch_id: null, status: "new", admin_notes: "Demo record only", privacy_consent_at: new Date().toISOString() });
    await seed(db, "enquiries", "legacy-editor-enquiry", { id: demoId(4), reference: "DEMO-ENQ-LEGACY", enquiry_type: "general", customer_name: "Demo editor enquiry", customer_email: "editor@example.invalid", customer_phone: "+15555550104", subject: "Demo editor route", message: "Fictional local record retained for the administrator editor example.", service_id: service, course_id: null, batch_id: null, status: "contacted", admin_notes: "Demo record only", privacy_consent_at: new Date().toISOString() });
    await seed(db, "enquiries", "course-enquiry", { id: demoId(20), reference: "DEMO-COURSE-001", enquiry_type: "course", customer_name: "Demo student enquiry", customer_email: "student@example.invalid", customer_phone: "+15555550103", subject: null, message: "Fictional course enquiry used for local CMS training.", service_id: null, course_id: course, batch_id: batch, status: "interested", admin_notes: "Demo record only", privacy_consent_at: new Date().toISOString() });
    await seedHomepage(db);
    await seedBlankWebsiteSettings(db);

    const admins = await db.collection("admin_profiles").find({ is_active: true }).toArray();
    await Promise.all(admins.map((admin, index) => seed(db, "notifications", `notification-${admin.id}`, { id: demoId(30 + index), recipient_id: admin.id, dedupe_key: `demo-${admin.id}`, event_type: "demo_seeded", category: "system", title: "Demo data is ready", reference: "DEMO", related_id: service, read_at: null })));
    console.log("Demo data is ready. All records are marked as fictional demo content.");
  } finally {
    await client.close();
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "Could not seed demo data.");
  process.exitCode = 1;
});
