import { randomUUID } from "node:crypto";
import { publicMetadata } from "@/lib/public-metadata";
import { publicPages } from "@/lib/site";
import { cmsEnabled } from "@/lib/cms/config";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { CmsPublicListing } from "@/components/sections/cms/listing-page";
import { ServicesFAQ } from "@/components/sections/services/services-faq";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { EnquiryForm } from "@/components/sections/booking/enquiry-form";
import { CourseContact } from "@/components/sections/courses/course-contact";
import { getCmsImage, getCmsSettings, getGeneralCmsFaqs, publicHttpsLink } from "@/lib/cms/public-content";
import { getPublicCourse } from "@/lib/courses/queries";
import { getCmsServices } from "@/lib/cms/public-services";
import { bookingSlug, isApprovedMapUrl } from "@reenusri/shared/lib/validation/booking";

const page = publicPages.contact;

export const metadata = publicMetadata("/contact", page.title, page.description);

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const isCourse = query.type === "course" || typeof query.course === "string";
  const [settings, faqs, services, candidate] = await Promise.all([
    getCmsSettings(), getGeneralCmsFaqs(), isCourse ? [] : getCmsServices(),
    typeof query.course === "string" ? getPublicCourse(query.course) : null,
  ]);
  const banner = settings?.contact_banner_path ? await getCmsImage(settings.contact_banner_path, "Contact Reenusri") : undefined;
  const serviceSlug = bookingSlug.safeParse(query.service).data;
  const service = services.find(item => item.slug === serviceSlug);
  const course = candidate?.accepts_enquiries ? candidate : null;
  const related = course?.title ?? service?.name;
  const type = query.type === "bridal" || query.type === "other" ? query.type : query.type === "service" || query.service ? "service" : "general";
  const map = settings?.contact_map_url;
  const email = settings?.email && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(settings.email) ? settings.email : null;
  const phone = settings?.phone && /^\+?[1-9]\d{7,14}$/.test(settings.phone) ? settings.phone : null;
  const message = course ? `Hi, I am interested in your ${course.title}. Please share the course details, fees and upcoming batch information.`
    : related ? `Hi, I would like to enquire about ${related}.` : undefined;
  const socials = [["Instagram", settings?.instagram_url], ["Facebook", settings?.facebook_url], ["YouTube", settings?.youtube_url]];
  const contacts = [
    ["Email", email && `mailto:${email}${related ? `?subject=${encodeURIComponent(`Enquiry about ${related}`)}` : ""}`, email],
    ["Phone", phone && `tel:${phone}`, phone],
    ["WhatsApp", getWhatsAppHref(message, settings?.whatsapp ?? null), "Message on WhatsApp"],
    ...socials.map(([label, value]) => [label, publicHttpsLink(value), label]),
  ].filter(([, href]) => Boolean(href));

  return <>
    <CmsPublicListing page={page} photo={banner}>
      <nav aria-label="Enquiry forms" className="mb-6 flex flex-wrap gap-2">
        <ButtonLink aria-current={isCourse ? undefined : "page"} href="/contact" size="sm" variant={isCourse ? "outline" : "primary"}>General and makeup enquiries</ButtonLink>
        <ButtonLink aria-current={isCourse ? "page" : undefined} href="/contact?type=course" size="sm" variant={isCourse ? "primary" : "outline"}>Course admissions</ButtonLink>
      </nav>
      <div className="mb-8 max-w-3xl">
        {isCourse ? <CourseContact batch={typeof query.batch === "string" ? query.batch : undefined} course={typeof query.course === "string" ? query.course : undefined} />
          : cmsEnabled() ? <>
            {query.service && !service && <p className="mb-4 text-sm text-muted" role="status">That service is unavailable. You can still send an enquiry.</p>}
            <EnquiryForm notice={settings?.customer_privacy_notice} request={randomUUID()} service={service?.id}
              services={services.map(({ id, name }) => ({ id, name }))} type={type} />
          </> : <EmptyState title="Online enquiries are currently unavailable" description="Approved contact details will appear here when available." />}
      </div>
      {contacts.length || settings?.address || settings?.business_hours ? <Card className="max-w-2xl space-y-4 p-4 sm:p-6">
        <h2 className="font-display text-2xl text-inverse">{related ? `Enquire about ${related}` : "Get in touch"}</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          {contacts.map(([label, href, text]) => <div key={label} className="min-w-0"><dt className="font-semibold">{label}</dt><dd><a className="inline-flex min-h-11 items-center text-action underline underline-offset-4 [overflow-wrap:anywhere]" href={href ?? undefined}>{text}</a></dd></div>)}
          {settings?.address && <div><dt className="font-semibold">Address</dt><dd className="whitespace-pre-line text-muted [overflow-wrap:anywhere]">{settings.address}</dd></div>}
          {settings?.business_hours && <div><dt className="font-semibold">Business hours</dt><dd className="whitespace-pre-line text-muted [overflow-wrap:anywhere]">{settings.business_hours}</dd></div>}
        </dl>
      </Card> : null}
      {settings?.address && map && isApprovedMapUrl(map) && <iframe className="mt-6 aspect-video w-full max-w-2xl rounded-xl border border-line" loading="lazy"
        referrerPolicy="no-referrer" src={map} title="Map of the approved studio location" />}
    </CmsPublicListing>
    <ServicesFAQ items={faqs} />
  </>;
}
