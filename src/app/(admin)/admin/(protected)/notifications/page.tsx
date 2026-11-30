import { z } from "zod";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { DeliveryHistory } from "@/components/admin/notifications/delivery-history";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/form-field";
import { bookingTimestamp } from "@/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { getInboxSummary } from "@/lib/notifications/inbox";
import { markNotificationRead } from "@/lib/notifications/inbox-actions";
import { notificationCategories, notificationRelatedHref, type NotificationCategory } from "@/types/notification";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const { db } = await requireCmsAdmin();
  const params = await searchParams;
  const category = typeof params.type === "string" && Object.hasOwn(notificationCategories,params.type) ? params.type as NotificationCategory : undefined;
  const status = z.enum(["read","unread"]).safeParse(params.read).data;
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1,Number(params.page)) : 1;
  let query = db.from("notifications").select("*",{count:"exact"});
  if (category) query = query.eq("category",category);
  if (status === "read") query = query.not("read_at","is",null);
  if (status === "unread") query = query.is("read_at",null);
  const [inbox, summary, site] = await Promise.all([
    query.order("created_at",{ascending:false}).order("id").range((page-1)*15,page*15-1),getInboxSummary(),
    db.from("site_settings").select("booking_timezone").maybeSingle(),
  ]);
  function pageHref(next: number) {
    const search = new URLSearchParams({ page: String(next) });
    if (status) search.set("read",status);
    if (category) search.set("type",category);
    return "/admin/notifications?" + search;
  }

  return <>
    <CmsHeading actions={<ButtonLink href="/admin/settings/notifications" variant="outline">Notification settings</ButtonLink>} title="Notifications" />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">{summary?.unread ?? 0} unread</p>
      {!!summary?.unread && <form action={markNotificationRead}><Button size="sm" type="submit" variant="outline">Mark all as read</Button></form>}
    </div>
    <form className="mb-5 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3" role="search">
      <Select defaultValue={status ?? ""} label="Read status" name="read"><option value="">All notifications</option><option value="unread">Unread</option><option value="read">Read</option></Select>
      <Select defaultValue={category ?? ""} label="Notification category" name="type"><option value="">All categories</option>
        {Object.entries(notificationCategories).map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select>
      <Button className="justify-self-start" type="submit" variant="outline">Filter inbox</Button>
    </form>
    {inbox.error ? <EmptyState title="Notifications unavailable" description="Reload the notification centre to try again." />
      : inbox.data.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {inbox.data.map(item => {
          const href = notificationRelatedHref(item);
          return <li className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-4 [overflow-wrap:anywhere]" key={item.id}>
            <div className="min-w-0 space-y-1"><Badge tone={item.read_at ? "neutral" : "rose"}>{item.read_at ? notificationCategories[item.category] : "Unread"}</Badge>
              <p className="font-semibold">{item.title}</p>
              <p className="text-sm text-muted">{item.reference && item.reference + " · "}{bookingTimestamp(item.created_at,site.data?.booking_timezone ?? "Asia/Kolkata")}</p></div>
            <div className="flex flex-wrap gap-2">
              {href && <ButtonLink href={href} size="sm" variant="outline">View related record</ButtonLink>}
              {!item.read_at && <form action={markNotificationRead}><input name="id" type="hidden" value={item.id} /><Button size="sm" type="submit" variant="ghost">Mark as read</Button></form>}
            </div>
          </li>;
        })}
      </ul> : <EmptyState title="No matching notifications" description="New booking and enquiry updates will appear here." />}
    {(page>1 || page*15<(inbox.count ?? 0)) && <nav aria-label="Notification pages" className="my-4 flex flex-wrap gap-2">
      {page>1 && <ButtonLink href={pageHref(page-1)} size="sm" variant="outline">Previous inbox page</ButtonLink>}
      {page*15<(inbox.count ?? 0) && <ButtonLink href={pageHref(page+1)} size="sm" variant="outline">Next inbox page</ButtonLink>}
    </nav>}
    <DeliveryHistory params={params} zone={site.data?.booking_timezone ?? "Asia/Kolkata"} />
  </>;
}
