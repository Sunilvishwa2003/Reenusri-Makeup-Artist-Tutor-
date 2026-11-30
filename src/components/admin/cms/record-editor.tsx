import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsHeading } from "./page-heading";
import { CmsEditForm, TransitionForm } from "./edit-form";
import { CourseBatchesPanel } from "@/components/admin/courses/course-batches-panel";
import { MediaUpload } from "./media-uploader";
import { getGalleryUploadLimits } from "@/lib/gallery/upload-limits";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { getCmsRecord, loadCmsForm } from "@/lib/cms/admin-content";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoMediaStatus } from "@/lib/mongo-cms";
import { MediaStorageStatus } from "@/components/admin/cms/media-storage-status";
import { courseFormGroups, getCmsModule, getModuleFields, type CmsRecord } from "@/lib/cms/modules";
import { cmsRecordId } from "@/lib/validation/cms";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { ConsentSummary } from "@/components/admin/notifications/consent-summary";
import { z } from "zod";
import { enquiryTypes, type EnquiryType } from "@/types/booking";

const customerFields = [
  ["customer_name", "Customer name"], ["customer_email", "Email"], ["customer_phone", "Phone"],
  ["subject", "Subject"], ["requested_date", "Requested date"], ["message", "Message"], ["created_at", "Received"],
  ["reference", "Reference number"], ["preferred_training_mode", "Preferred training mode"], ["makeup_experience", "Makeup experience"],
  ["privacy_consent_at", "Privacy consent received"],
] as const;

export async function CmsRecordEditor({ moduleKey, id, saved, galleryAssociation }: Readonly<{ moduleKey: string; id?: string; saved?: boolean; galleryAssociation?: { service?: string; artist?: string; course?: string } }>) {
  const { db } = await requireCmsAdmin();
  const definition = getCmsModule(moduleKey);
  if (!definition || (!id && definition.existingOnly) || (id && !cmsRecordId.safeParse(id).success)) notFound();
  const base = `/admin/${moduleKey}`;
  let record: CmsRecord | undefined;
  if (id) {
    const result = await getCmsRecord(db, definition, id);
    if (result.error) return <><CmsHeading title={definition.label} /><EmptyState title="Record unavailable" description="The database did not respond." /></>;
    if (!result.record) notFound();
    record = result.record;
  }
  const fields = getModuleFields(definition, record);
  const [data, service, artist, course, linkedBooking] = await Promise.all([
    loadCmsForm(db, definition, fields, record),
    definition.customerQueue && typeof record?.service_id === "string" ? db.from("services").select("title").eq("id", record.service_id).maybeSingle() : null,
    definition.customerQueue && typeof record?.artist_id === "string" ? db.from("artists").select("title").eq("id", record.artist_id).maybeSingle() : null,
    definition.customerQueue && typeof record?.course_id === "string" ? db.from("courses").select("title").eq("id", record.course_id).maybeSingle() : null,
    moduleKey === "enquiries" && record ? db.from("bookings").select("id,booking_reference").eq("source_enquiry_id", record.id).maybeSingle() : null,
  ]);
  const title = id ? String(record?.title ?? record?.business_name ?? record?.customer_name ?? definition.label) : `Add ${definition.singular}`;
  const archived = Boolean(record?.archived_at);
  const type = typeof record?.enquiry_type === "string" && Object.hasOwn(enquiryTypes,record.enquiry_type) ? record.enquiry_type as EnquiryType : undefined;
  const assigned = [["Service", service?.data?.title], ["Artist", artist?.data?.title], ["Course", course?.data?.title],
    ["Enquiry type", type ? enquiryTypes[type] : undefined]] as const;
  const phone = typeof record?.customer_phone === "string" && /^\+?[1-9]\d{7,14}$/.test(record.customer_phone) ? record.customer_phone : null;
  const email = z.email().safeParse(record?.customer_email).data;
  const whatsapp = getWhatsAppHref(typeof record?.reference === "string" ? "Hi, I’m following up on enquiry " + record.reference + "." : undefined, phone);
  const canViewPublic = record?.publication_status === "published" && !archived && typeof record.slug === "string"
    && (moduleKey === "services" || moduleKey === "courses");
  const supportsMedia = fields.some(field => field.kind === "image" || field.kind === "media");
  const mediaStatus = supportsMedia && mongoSelected() ? await mongoMediaStatus() : null;
  const courseId = String(record?.course_id ?? galleryAssociation?.course ?? "");
  const initial = moduleKey === "gallery" && !id ? { ...data.values, service_id: galleryAssociation?.service, artist_id: galleryAssociation?.artist, course_id: galleryAssociation?.course }
    : moduleKey === "course-batches" && !id ? { ...data.values, course_id: galleryAssociation?.course } : data.values;

  return (
    <>
      <CmsHeading title={title} parent={moduleKey === "settings" ? undefined : { label: definition.label, href: base }} actions={canViewPublic && <ButtonLink href={`/${moduleKey}/${record?.slug}`} size="sm" variant="outline">View public page</ButtonLink>} />
      {saved && <p className="mb-4 rounded-lg bg-surface p-3 text-sm" role="status">Changes saved.</p>}
      {archived && <p className="mb-4 text-sm text-muted">This record is archived. Restore it before publishing.</p>}
      {moduleKey === "courses" && <nav aria-label="Course editor sections" className="mb-4 flex flex-wrap gap-2">
        {courseFormGroups.map(group => <ButtonLink href={`#${group.id}`} key={group.id} size="sm" variant="outline">{group.title}</ButtonLink>)}
        {id && <><ButtonLink href={`/admin/courses/${id}/syllabus`} size="sm" variant="outline">Manage syllabus</ButtonLink>
          <ButtonLink href="#course-batches" size="sm" variant="outline">Batches</ButtonLink></>}
      </nav>}
      {moduleKey === "course-batches" && courseId && <ButtonLink className="mb-4" href={`/admin/courses/${courseId}/edit#course-batches`} size="sm" variant="outline">Back to course batches</ButtonLink>}
      {definition.customerQueue && record && <dl className="mb-5 grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        {customerFields.filter(([field]) => Boolean(record[field])).map(([field, label]) => <div key={field}><dt className="text-sm font-semibold text-inverse">{label}</dt><dd className="mt-1 whitespace-pre-line break-words text-muted">{field === "created_at" || field === "privacy_consent_at" ? new Date(String(record[field])).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : String(record[field])}</dd></div>)}
        {assigned.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-sm font-semibold text-inverse">{label}</dt><dd className="mt-1 break-words text-muted">{value}</dd></div>)}
      </dl>}
      {moduleKey === "enquiries" && record && <div className="mb-5 flex flex-wrap gap-2">
        {phone && <ButtonLink href={"tel:" + phone} size="sm" variant="outline">Call customer</ButtonLink>}
        {email && <ButtonLink href={"mailto:" + email} size="sm" variant="outline">Email customer</ButtonLink>}
        {whatsapp && <ButtonLink href={whatsapp} rel="noopener noreferrer" size="sm" target="_blank" variant="outline">Contact on WhatsApp</ButtonLink>}
        {linkedBooking?.data ? <ButtonLink href={"/admin/bookings/" + linkedBooking.data.id} size="sm">View linked booking</ButtonLink>
          : !linkedBooking?.error && (type === "service" || type === "bridal") && <ButtonLink href={"/admin/bookings/new?enquiry=" + record.id} size="sm">Convert to booking</ButtonLink>}
      </div>}
      {moduleKey === "settings" && <ButtonLink className="mb-5" href="/admin/availability#booking-settings" size="sm" variant="outline">Booking and contact form settings</ButtonLink>}
      {moduleKey === "settings" && <ButtonLink className="mb-5 ml-2" href="/admin/settings/notifications" size="sm" variant="outline">Notification settings</ButtonLink>}
      {moduleKey === "enquiries" && record && <ConsentSummary id={record.id} kind="enquiry" />}
      {supportsMedia && <details className="mb-4 rounded-xl border border-line bg-surface px-4 py-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-inverse">Upload to media library</summary>
        <div className="max-w-xl space-y-3 pb-3">
          <p className="text-sm text-muted">Uploaded files become available in the media fields below. Manage shared files in the <Link className="text-action underline underline-offset-4" href="/admin/gallery">gallery library</Link>.</p>
          {mongoSelected() && <MediaStorageStatus status={mediaStatus} />}
          <MediaUpload disabled={mongoSelected() && !mediaStatus?.uploadsAvailable} disabledMessage={mediaStatus?.message} limits={getGalleryUploadLimits()} />
        </div>
      </details>}
      {data.error ? <EmptyState title="Editor unavailable" description="The form data did not load. Refresh before editing." /> :
        <CmsEditForm archived={archived} fields={fields} id={id ?? null} key={record?.updated_at ?? "new"} moduleKey={moduleKey} options={data.options} source={data.source} values={initial} version={record?.updated_at ?? null} />}
      {id && moduleKey === "courses" && <CourseBatchesPanel archived={archived} id={id} />}
      {id && moduleKey === "courses" && !archived && <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink href={`/admin/gallery/new?course=${id}`} size="sm" variant="outline">Associate training media</ButtonLink>
        <ButtonLink href="/admin/testimonials" size="sm" variant="outline">Manage student testimonials</ButtonLink>
        <ButtonLink href="/admin/faqs" size="sm" variant="outline">Manage course FAQs</ButtonLink>
      </div>}
      {id && (moduleKey === "services" || moduleKey === "artists") && <section aria-labelledby="assigned-gallery" className="mt-6 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl text-inverse" id="assigned-gallery">Related gallery media</h2>
        {data.gallery.length > 0 && <ul className="my-3 space-y-2">{data.gallery.map(item => <li key={item.id}><Link className="inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href={`/admin/gallery/${item.id}/edit`}>{item.title}</Link></li>)}</ul>}
        <ButtonLink className="mt-3" href={`/admin/gallery/new?${moduleKey === "services" ? "service" : "artist"}=${id}`} size="sm" variant="outline">Associate gallery media</ButtonLink>
      </section>}
      {record && definition.publishable && !definition.existingOnly && definition.canArchive !== false && <section aria-label="Record management" className="mt-6 flex flex-wrap gap-3">
        {archived ? <>
          <TransitionForm id={record.id} moduleKey={moduleKey} operation="restore" version={record.updated_at} />
          {!data.source?.catalogue_key && <TransitionForm id={record.id} moduleKey={moduleKey} operation="delete" version={record.updated_at} />}
        </> : <TransitionForm id={record.id} moduleKey={moduleKey} operation="archive" version={record.updated_at} />}
      </section>}
    </>
  );
}
