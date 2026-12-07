import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { ExpiredUploadCleanup, MediaRemoval } from "@/components/admin/cms/media-library";
import { MediaUpload } from "@/components/admin/cms/media-uploader";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/form-field";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { categoryOptions, cmsPageSize, listCmsRecords, searchParam, type AdminSearch } from "@/lib/cms/admin-content";
import { getCmsModule } from "@reenusri/shared/lib/cms/modules";
import { getGalleryUploadLimits } from "@/lib/gallery/upload-limits";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoMediaStatus } from "@/lib/mongo-cms";
import { MediaStorageStatus } from "@/components/admin/cms/media-storage-status";
import { courseLevels, courseEnquiryStatuses } from "@reenusri/shared/types/course";
import { enquiryTypes, type EnquiryType } from "@reenusri/shared/types/booking";
import { uuid } from "@reenusri/shared/lib/validation/cms";

export default async function AdminModulePage({ params, searchParams }: {
  params: Promise<{ module: string }>;
  searchParams: Promise<AdminSearch>;
}) {
  const { db } = await requireCmsAdmin();
  const [{ module: key }, search] = await Promise.all([params, searchParams]);
  const definition = getCmsModule(key);
  if (!definition) notFound();
  const base = `/admin/${key}`;
  if (definition.table === "site_settings") {
    const { data } = await db.from("site_settings").select("id").maybeSingle();
    if (data) redirect(`${base}/${data.id}/edit`);
    return <><CmsHeading title={definition.label} /><EmptyState title="Settings unavailable" description="Check the MongoDB CMS connection and try again." /></>;
  }

  const includeCourses = key === "enquiries" || key === "course-batches";
  const selectedCourse = uuid.safeParse(searchParam(search, "course")).data;
  let batchesQuery = db.from("course_batches").select("id,title,start_date").order("start_date").limit(500);
  if (selectedCourse) batchesQuery = batchesQuery.eq("course_id", selectedCourse);
  const [result, categories, media, courses, batches, enquiryServices, mediaStatus] = await Promise.all([
    listCmsRecords(db, definition, search),
    definition.categoryFilter ? categoryOptions(db, definition.categoryFilter) : null,
    definition.table === "gallery" ? db.from("media_assets").select("path,title,mime_type").order("created_at", { ascending: false }).limit(300) : null,
    includeCourses ? db.from("courses").select("id,title").order("title").limit(500) : null,
    key === "enquiries" ? batchesQuery : null,
    key === "enquiries" ? db.from("services").select("id,title").order("title") : null,
    mongoSelected() && key === "gallery" ? mongoMediaStatus() : null,
  ]);
  const statuses = definition.publishable
    ? [{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, ...(definition.existingOnly || definition.canArchive === false ? [] : [{ value: "archived", label: "Archived" }])]
    : definition.fields[0].options ?? [];
  const categoryLabels = new Map(categories?.options.map(option => [option.value, option.label]));
  const pageCount = Math.max(1, Math.ceil(result.count / cmsPageSize));
  function pageHref(page: number) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries({ q: result.keyword, status: result.status, sort: result.sort, category: result.category,
      type: result.mediaType, level: result.level, course: result.course, batch: result.batch, enquiry_type: result.enquiryType, service: result.service })) {
      if (value) query.set(name, value);
    }
    if (page > 1) query.set("page", String(page));
    return `${base}${query.size ? `?${query}` : ""}`;
  }

  return (
    <>
      <CmsHeading title={definition.label} actions={!definition.existingOnly && <ButtonLink href={`${base}/new${key === "course-batches" && selectedCourse ? `?course=${selectedCourse}` : ""}`}>Add {definition.singular}</ButtonLink>} />
      {searchParam(search, "deleted") === "1" && <p className="mb-4 rounded-lg bg-surface p-3 text-sm" role="status">Record removed.</p>}
      {key === "homepage" && <p className="mb-4 max-w-3xl text-sm text-muted">Use display order to change the page sequence and publication to show or hide a section. Choose featured records inside a section, or use the featured setting on individual records.</p>}
      {key === "gallery" && <div className="mb-6 grid gap-4 xl:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-line bg-surface p-4" aria-labelledby="upload-title">
          <h2 className="font-display text-2xl text-inverse" id="upload-title">Upload media</h2>{mongoSelected() && <MediaStorageStatus status={mediaStatus} />}<MediaUpload disabled={mongoSelected() && !mediaStatus?.uploadsAvailable} disabledMessage={mediaStatus?.message} gallery limits={getGalleryUploadLimits()} />
        </section>
        <details className="rounded-xl border border-line bg-surface p-4">
          <summary className="min-h-11 cursor-pointer font-display text-2xl text-inverse">Manage media files</summary>
          <div className="mt-3 space-y-4">
            <MediaUpload disabled={mongoSelected() && !mediaStatus?.uploadsAvailable} disabledMessage={mediaStatus?.message} limits={getGalleryUploadLimits()} />
            {media?.error ? <p className="text-sm text-error">The media library could not be loaded.</p> : <MediaRemoval options={(media?.data ?? []).map(row => ({ value: row.path, label: row.title, mime: row.mime_type }))} />}
            <ExpiredUploadCleanup />
          </div>
        </details>
      </div>}
      <form className="mb-5 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 xl:flex xl:flex-wrap" role="search">
        <Input defaultValue={result.keyword} label={key === "enquiries" ? "Search name, reference or phone" : "Search by name"} maxLength={100} name="q" type="search" />
        {definition.categoryFilter && <Select defaultValue={result.category} label="Category" name="category">
          <option value="">All categories</option>
          {categories?.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>}
        {key === "gallery" && <Select defaultValue={result.mediaType} label="Media type" name="type">
          <option value="">All media</option><option value="image">Images</option><option value="video">Videos</option>
        </Select>}
        {key === "courses" && <Select defaultValue={result.level} label="Course level" name="level">
          <option value="">All levels</option>
          {Object.entries(courseLevels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>}
        {includeCourses && <Select defaultValue={result.course} label="Course" name="course">
          <option value="">All courses</option>
          {courses?.data?.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
        </Select>}
        {key === "enquiries" && <Select defaultValue={result.batch} label="Batch" name="batch">
          <option value="">All batches</option>
          {batches?.data?.map(batch => <option key={batch.id} value={batch.id}>{batch.title} · {batch.start_date}</option>)}
        </Select>}
        {key === "enquiries" && <>
          <Select defaultValue={result.enquiryType} label="Enquiry type" name="enquiry_type">
            <option value="">All enquiry types</option>
            {Object.entries(enquiryTypes).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Select defaultValue={result.service} label="Related service" name="service">
            <option value="">All services</option>
            {enquiryServices?.data?.map(service => <option key={service.id} value={service.id}>{service.title}</option>)}
          </Select>
        </>}
        <Select defaultValue={result.status} label="Status" name="status">
          <option value="">All {definition.publishable ? "current" : "statuses"}</option>
          {statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
        <Select defaultValue={result.sort} label="Sort by" name="sort">
          <option value="">{definition.customerQueue ? "Newest first" : "Display order"}</option>
          <option value="name">Name</option>
          {!definition.customerQueue && <option value="recent">Newest first</option>}
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline">Apply filters</Button>
          {(result.keyword || result.category || result.status || result.sort || result.mediaType || result.level || result.course || result.batch || result.enquiryType || result.service) && <ButtonLink href={base} variant="ghost">Reset</ButtonLink>}
        </div>
      </form>
      {result.error || categories?.error || courses?.error || batches?.error || enquiryServices?.error ? <EmptyState title="Records unavailable" description="The database did not respond. Try again." action={<ButtonLink href={pageHref(result.page)} variant="outline">Try again</ButtonLink>} />
      : result.rows.length === 0 ? <EmptyState title="No matching records" description="Try changing the filters." action={result.page > 1 ? <ButtonLink href={pageHref(1)} variant="outline">First page</ButtonLink> : undefined} /> : (
        <>
          <p className="mb-3 text-sm text-muted">{result.count} {result.count === 1 ? "record" : "records"}</p>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {result.rows.map(row => {
              const title = String(row.title ?? row.customer_name ?? "Untitled");
              const status = row.archived_at ? "archived" : String(row.publication_status ?? row.status ?? "");
              const category = categoryLabels.get(String(row.category_id));
              const thumbnail = key === "gallery" ? row.thumbnail_path ?? (row.media_type === "image" ? row.media_path : null) : null;
              return <li className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-3" key={row.id}>
                <div className="flex min-w-0 items-center gap-3">
                {typeof thumbnail === "string" && <Image alt="" className="size-12 shrink-0 rounded-md bg-background object-contain" height={48}
                  src={`/api/admin/media/${thumbnail}`} unoptimized width={48} />}
                <div className="min-w-0 max-w-full">
                  <Link aria-label={`Open ${title}`} className="inline-flex min-h-11 items-center font-semibold text-action underline-offset-4 [overflow-wrap:anywhere] hover:underline" href={`${base}/${row.id}/edit`}>{title}</Link>
                  <div className="flex flex-wrap items-center gap-2">
                    {status && <Badge tone={status === "published" || status === "admission_confirmed" ? "rose" : "neutral"}><span className="capitalize">{key === "enquiries" && Object.hasOwn(courseEnquiryStatuses, status)
                      ? courseEnquiryStatuses[status as keyof typeof courseEnquiryStatuses] : status.replaceAll("_", " ")}</span></Badge>}
                    {key === "enquiries" && typeof row.reference === "string" && <span className="text-sm text-muted">{row.reference}</span>}
                    {key === "enquiries" && typeof row.enquiry_type === "string" && Object.hasOwn(enquiryTypes,row.enquiry_type)
                      && <Badge tone="neutral">{enquiryTypes[row.enquiry_type as EnquiryType]}</Badge>}
                    {category && <span className="text-sm text-muted">{category}</span>}
                    {key === "gallery" && typeof row.media_type === "string" && <span className="text-sm text-muted capitalize">{row.media_type}</span>}
                  </div>
                </div>
                </div>
                <ButtonLink aria-label={`${definition.customerQueue ? "View" : "Edit"} ${title}`} href={`${base}/${row.id}/edit`} size="sm" variant="outline">{definition.customerQueue ? "View" : "Edit"}</ButtonLink>
              </li>;
            })}
          </ul>
          <nav aria-label="Results pages" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
            {result.page > 1 && <ButtonLink href={pageHref(result.page - 1)} size="sm" variant="outline">Previous</ButtonLink>}
            <span>Page {result.page} of {pageCount}</span>
            {result.page < pageCount && <ButtonLink href={pageHref(result.page + 1)} size="sm" variant="outline">Next</ButtonLink>}
          </nav>
        </>
      )}
    </>
  );
}
