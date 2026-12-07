import { CmsHeading } from "@/components/admin/cms/page-heading";
import { Card } from "@/components/ui/card";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoMediaStatus } from "@/lib/mongo-cms";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default async function DashboardPage() {
  const { db } = await requireCmsAdmin();
  const requests = [
    { label: "Total services", href: "/admin/services", query: db.from("services").select("id", { count: "exact", head: true }).is("archived_at", null) },
    { label: "Total artists", href: "/admin/artists", query: db.from("artists").select("id", { count: "exact", head: true }).is("archived_at", null) },
    { label: "Total courses", href: "/admin/courses", query: db.from("courses").select("id", { count: "exact", head: true }).is("archived_at", null) },
    { label: "Published gallery items", href: "/admin/gallery", query: db.from("gallery").select("id", { count: "exact", head: true }).eq("publication_status", "published").is("archived_at", null) },
    { label: "Total bookings", href: "/admin/bookings", query: db.from("bookings").select("id", { count: "exact", head: true }) },
    { label: "Pending bookings", href: "/admin/bookings", query: db.from("bookings").select("id", { count: "exact", head: true }).eq("status", "pending") },
    { label: "New enquiries", href: "/admin/enquiries", query: db.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new") },
  ];
  const [counts, activity, media] = await Promise.all([
    Promise.all(requests.map(({ query }) => query)),
    db.from("audit_logs").select("id, entity, operation, created_at").order("created_at", { ascending: false }).limit(10),
    mongoSelected() ? mongoMediaStatus() : null,
  ]);

  return (
    <>
      <CmsHeading title="Overview" />
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {requests.map(({ label, href }, index) => (
          <div className="group relative min-h-28 rounded-2xl border border-line bg-surface p-5 shadow-soft motion-safe:transition-colors hover:bg-secondary/15" key={label}>
            <dt className="flex items-start justify-between gap-2 text-sm font-medium text-muted"><Link className="after:absolute after:inset-0 after:rounded-2xl" href={href}>{label}</Link><ArrowUpRight aria-hidden="true" className="shrink-0 text-action motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" size={18} /></dt>
            <dd className="mt-2 font-display text-3xl text-inverse">{counts[index].error ? <span className="font-sans text-sm text-error">Unavailable</span> : counts[index].count}</dd>
          </div>
        ))}
      </dl>
      {mongoSelected() && <Card className="mt-6 p-4 sm:p-6">
        <h2 className="font-display text-2xl text-inverse">Media storage</h2>
        {media ? <p className="mt-2 text-sm text-muted">Active provider: {media.provider === "gridfs" ? "GridFS" : "Cloudinary"}. Uploads are {media.uploadsAvailable ? "available" : "disabled"}. {media.message}</p>
          : <p className="mt-2 text-sm text-error">Media storage status is unavailable. Uploads are disabled until the CMS connection is restored.</p>}
      </Card>}
      <Card className="mt-6 p-4 sm:p-6">
        <h2 className="font-display text-2xl text-inverse">Recent activity</h2>
        {activity.error ? <p className="mt-3 text-sm text-error">Activity is currently unavailable.</p> : activity.data.length === 0 ? <p className="mt-3 text-sm text-muted">No changes have been recorded yet.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {activity.data.map(event => <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={event.id}><span className="capitalize">{event.operation} · {event.entity.replaceAll("_", " ")}</span><time className="text-muted" dateTime={event.created_at}>{new Date(event.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</time></li>)}
          </ul>
        )}
      </Card>
    </>
  );
}
