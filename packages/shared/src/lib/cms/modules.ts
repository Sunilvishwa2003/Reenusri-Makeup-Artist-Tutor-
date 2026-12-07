import type { Rows } from "@reenusri/shared/types/database";
import { batchStatuses, courseEnquiryStatuses, courseLevels, durationUnits, trainingModes } from "@reenusri/shared/types/course";

export type FieldKind = "text" | "paragraph" | "lines" | "money" | "integer" | "date" | "toggle" | "choice" | "image" | "media" | "email" | "phone" | "url" | "reference" | "multiple";
export interface CmsField {
  name: string;
  label: string;
  kind?: FieldKind;
  required?: boolean;
  max?: number;
  min?: number;
  options?: readonly { value: string; label: string }[];
  reference?: "categories" | "services" | "artists" | "courses" | "gallery" | "testimonials" | "course_batches";
  categoryKind?: "service" | "gallery";
  description?: string;
}

type ManagedTable = Exclude<keyof Rows, "admin_profiles" | "artist_services" | "course_artists" | "course_modules" | "course_topics" | "course_admissions" | "media_assets" | "media_uploads" | "audit_logs" | "service_catalogue_sources">;
export interface CmsModule {
  table: ManagedTable;
  label: string;
  singular: string;
  fields: readonly CmsField[];
  publishable?: boolean;
  categoryFilter?: "service" | "gallery";
  existingOnly?: boolean;
  canArchive?: boolean;
  customerQueue?: boolean;
}

const field = (name: string, label: string, kind: FieldKind = "text", extra: Omit<CmsField, "name" | "label" | "kind"> = {}): CmsField => ({ name, label, kind, ...extra });
const choice = (name: string, label: string, options: Record<string, string>) => field(name, label, "choice", { required: true, options: Object.entries(options).map(([value, label]) => ({ value, label })) });
const optionalChoice = (name: string, label: string, options: Record<string, string>) => ({ ...choice(name, label, options), required: false });
const reference = (name: string, label: string, table: CmsField["reference"], extra: Partial<CmsField> = {}) => field(name, label, "reference", { reference: table, ...extra });
const multiple = (name: string, label: string, table: CmsField["reference"]) => field(name, label, "multiple", { reference: table });
const title = (label: string) => field("title", label, "text", { required: true, max: 160 });
const slug = field("slug", "URL slug", "text", { required: true, max: 120, description: "Use lowercase letters, numbers and hyphens. Keep published URLs stable." });
const paragraph = (name: string, label: string, max = 4000) => field(name, label, "paragraph", { max });
const image = (name: string, label: string) => field(name, label, "image");
const featured = field("is_featured", "Feature on the homepage", "toggle");
const duration = field("duration_minutes", "Duration in minutes", "integer", { min: 1, max: 100000 });
const price = field("price_inr", "Price in INR", "money", { min: 0.01, max: 9999999999.99 });
const priceType = choice("price_type", "Pricing type", { enquire: "Enquire for pricing", fixed: "Fixed", from: "Starting from" });
const socials = [field("instagram_url", "Instagram link", "url"), field("facebook_url", "Facebook link", "url"), field("youtube_url", "YouTube link", "url")];
const serviceCategory = reference("category_id", "Service category", "categories", { categoryKind: "service" });
const galleryCategory = reference("category_id", "Gallery category", "categories", { categoryKind: "gallery" });
const inclusions = field("inclusions", "Inclusions", "lines", { description: "Enter one confirmed inclusion per line." });
const publications = choice("publication_status", "Publication", { draft: "Draft", published: "Published" });
const order = field("display_order", "Display order", "integer", { min: 0, max: 1000000, description: "Lower numbers appear first." });

export const cmsModules = {
  services: {
    table: "services", label: "Services", singular: "service", publishable: true, categoryFilter: "service",
    fields: [title("Service name"), slug, serviceCategory, paragraph("short_description", "Short description", 400), paragraph("description", "Full description"),
      image("cover_path", "Cover image"), inclusions, priceType, price, duration, multiple("_artist_ids", "Assigned artists", "artists"),
      featured, field("is_bookable", "Offer this service on the booking page", "toggle"),
      field("seo_title", "SEO title", "text", { max: 160 }), paragraph("seo_description", "SEO description", 320)],
  },
  categories: {
    table: "categories", label: "Categories", singular: "category", publishable: true,
    fields: [title("Category name"), slug, choice("kind", "Category type", { service: "Service", gallery: "Gallery" }), paragraph("description", "Description"), image("image_path", "Category image")],
  },
  artists: {
    table: "artists", label: "Artists", singular: "artist", publishable: true,
    fields: [title("Artist name"), slug, field("professional_title", "Professional title"), image("profile_path", "Profile photo"),
      paragraph("biography", "Biography"), paragraph("experience", "Experience"), field("specializations", "Specializations", "lines"), field("certifications", "Certifications", "lines"),
      field("achievements", "Achievements", "lines"), multiple("_service_ids", "Assigned services", "services"), multiple("_course_ids", "Assigned courses", "courses"), ...socials, featured],
  },
  courses: {
    table: "courses", label: "Courses", singular: "course", publishable: true,
    fields: [title("Course name"), slug, image("image_path", "Course image"), image("banner_path", "Course banner image"), paragraph("short_description", "Short description", 400), paragraph("description", "Description"),
      optionalChoice("level", "Course level", courseLevels), optionalChoice("training_mode", "Training mode", trainingModes),
      field("duration_value", "Duration", "integer", { min: 1, max: 100000 }), optionalChoice("duration_unit", "Duration unit", durationUnits),
      { ...price, label: "Fee in INR" }, choice("price_type", "Pricing type", { enquire: "Enquire for course fees", fixed: "Fixed", from: "Starting from" }),
      paragraph("eligibility", "Eligibility"), field("requirements", "Course requirements", "lines"), field("learning_outcomes", "Learning outcomes", "lines"),
      paragraph("certification", "Certification details"), multiple("_artist_ids", "Instructors", "artists"),
      reference("_primary_artist_id", "Primary instructor", "artists", { description: "Choose one of the assigned instructors." }),
      field("seo_title", "SEO title", "text", { max: 160 }), paragraph("seo_description", "SEO description", 320),
      featured, field("accepts_enquiries", "Accept admission enquiries", "toggle")],
  },
  "course-batches": {
    table: "course_batches", label: "Course batches", singular: "batch", publishable: true, canArchive: false,
    fields: [reference("course_id", "Course", "courses", { required: true }), title("Batch name"),
      field("start_date", "Start date", "date", { required: true }), field("end_date", "End date", "date"), paragraph("schedule", "Batch schedule", 2000),
      optionalChoice("training_mode", "Batch training mode", trainingModes), field("training_location", "Training location", "text", { max: 320 }),
      field("capacity", "Capacity", "integer", { min: 1, max: 1000000, description: "Leave blank if the approved capacity is not known." }),
      choice("admission_status", "Admission status", batchStatuses)],
  },
  gallery: {
    table: "gallery", label: "Gallery", singular: "gallery item", publishable: true, categoryFilter: "gallery",
    fields: [title("Media title"), { ...slug, required: false, description: "Leave blank to keep the current slug or generate one for a new look." },
      field("media_path", "Image or video", "media"), { ...image("thumbnail_path", "Thumbnail image"), description: "Choose a thumbnail before publishing a video." },
      field("alt_text", "Image alt text or video label", "text", { max: 240 }), paragraph("description", "Description"),
      galleryCategory, reference("service_id", "Related service", "services"), reference("artist_id", "Related artist", "artists"),
      reference("course_id", "Related course", "courses"), featured],
  },
  packages: {
    table: "service_packages", label: "Packages", singular: "package", publishable: true,
    fields: [title("Package name"), reference("service_id", "Service", "services", { required: true }), image("cover_path", "Package cover image"), paragraph("description", "Description"), inclusions, priceType, price, duration],
  },
  testimonials: {
    table: "testimonials", label: "Testimonials", singular: "testimonial", publishable: true,
    fields: [title("Customer name"), field("quote", "Review", "paragraph", { required: true, max: 2000 }), field("rating", "Rating out of five", "integer", { min: 1, max: 5 }), image("image_path", "Customer photo"),
      field("context", "Context"), reference("course_id", "Related course", "courses"),
      field("is_approved", "Client approved this review for publication", "toggle"), featured],
  },
  faqs: {
    table: "faqs", label: "FAQs", singular: "FAQ", publishable: true,
    fields: [title("Question"), field("answer", "Answer", "paragraph", { required: true, max: 4000 }), reference("service_id", "Related service", "services"),
      serviceCategory, reference("course_id", "Related course", "courses"), field("is_academy", "Show on the academy page", "toggle",
        { description: "Leave Related course blank for an academy-wide answer." })],
  },
  homepage: {
    table: "homepage_sections", label: "Homepage", singular: "homepage section", publishable: true, existingOnly: true,
    fields: [title("Admin label"), field("heading", "Public heading", "text", { max: 160 }), paragraph("description", "Public copy", 1200),
      image("image_path", "Section image"), image("mobile_image_path", "Mobile section image"), field("primary_cta", "Primary action label"), field("secondary_cta", "Secondary action label")],
  },
  settings: {
    table: "site_settings", label: "Website settings", singular: "website settings", existingOnly: true,
    fields: [field("business_name", "Business name", "text", { required: true, max: 160 }), paragraph("business_description", "Business description", 600), image("logo_path", "Desktop header logo"), image("mobile_logo_path", "Mobile header logo"), image("footer_logo_path", "Footer logo"),
      image("favicon_path", "Favicon"), image("social_image_path", "Default social sharing image"), image("fallback_image_path", "Default website fallback image"),
      image("about_banner_path", "About page banner"), image("booking_banner_path", "Booking page banner"), image("contact_banner_path", "Contact page banner"),
      field("academy_heading", "Academy heading", "text", { max: 160 }), paragraph("academy_intro", "Academy introduction", 2000),
      field("email", "Public email", "email"), field("phone", "Public phone", "phone"), field("whatsapp", "WhatsApp number", "phone"),
      paragraph("address", "Business address"), paragraph("business_hours", "Business hours"), ...socials,
      field("seo_title", "Default SEO title", "text", { max: 160 }), paragraph("seo_description", "Default SEO description", 320)],
  },
  bookings: {
    table: "bookings", label: "Bookings", singular: "booking", existingOnly: true, customerQueue: true,
    fields: [choice("status", "Booking status", { pending: "Pending", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", rejected: "Rejected" })],
  },
  enquiries: {
    table: "enquiries", label: "Enquiries", singular: "enquiry", existingOnly: true, customerQueue: true,
    fields: [choice("status", "Enquiry status", courseEnquiryStatuses), paragraph("admin_notes", "Private admin notes")],
  },
} satisfies Record<string, CmsModule>;

export type CmsModuleKey = keyof typeof cmsModules;
export type CmsRecord = Record<string, unknown> & { id: string; updated_at: string };

export function getCmsModule(key: string): CmsModule | undefined {
  return Object.hasOwn(cmsModules, key) ? cmsModules[key as CmsModuleKey] : undefined;
}

const homepageFields: Record<string, readonly string[]> = {
  hero: ["heading", "description", "image_path", "mobile_image_path", "primary_cta", "secondary_cta"],
  artist: ["heading", "description", "image_path", "primary_cta"],
  courses: ["heading", "description", "image_path", "primary_cta"],
  services: ["heading", "description", "primary_cta"],
  portfolio: ["heading", "description", "primary_cta"],
  testimonials: ["heading", "description", "primary_cta"],
  booking: ["heading", "description", "primary_cta", "secondary_cta"],
  strengths: ["heading", "description"],
};
const homepageReferences: Record<string, CmsField["reference"]> = { services: "services", artist: "artists", courses: "courses", portfolio: "gallery", testimonials: "testimonials" };

export function getModuleFields(module: CmsModule, record?: CmsRecord) {
  let fields = module.fields;
  if (module.table === "enquiries" && record) {
    fields = record.course_id ? [...fields, reference("batch_id", "Admission batch", "course_batches", {
      description: "Confirmation requires a published batch with open admissions. Changing away from Admission Confirmed releases its seat.",
    })] : [choice("status", "Enquiry status", { new: "New", contacted: "Contacted", in_progress: "In progress", resolved: "Resolved", closed: "Closed" }), fields[1]];
  }
  if (module.table === "homepage_sections" && record) {
    const key = String(record.section_key);
    const names = homepageFields[key] ?? [];
    fields = fields.filter(item => item.name === "title" || names.includes(item.name));
    if (key === "portfolio") fields = [...fields, field("portfolio_limit", "Number of portfolio photos", "integer", { min: 1, max: 12, description: "Leave blank to show up to six photos." })];
    const table = homepageReferences[key];
    if (table) fields = [...fields, multiple("featured_ids", "Featured records", table)];
  }
  return module.publishable ? [...fields, order, publications] : fields;
}

export const courseFormGroups = [
  { id: "course-basic", title: "Basic information", names: ["title","slug","image_path","banner_path","short_description","description","level","training_mode","duration_value","duration_unit"] },
  { id: "course-fees", title: "Fees and requirements", names: ["price_type","price_inr","eligibility","learning_outcomes","requirements","certification"] },
  { id: "course-instructors", title: "Instructors", names: ["_artist_ids","_primary_artist_id"] },
  { id: "course-publication", title: "SEO and publication", names: ["seo_title","seo_description","display_order","is_featured","accepts_enquiries","publication_status"] },
];
