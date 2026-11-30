import { z } from "zod";
import { Button,ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input,Select } from "@/components/ui/form-field";
import { bookingTimestamp } from "@/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { notificationChannelSchema,notificationStatusSchema } from "@/lib/validation/notification";
import { notificationEvents,notificationStatuses } from "@/types/notification";
import { RetryDelivery } from "./retry-delivery";

const codes:Record<string,string>={
  channel_or_event_disabled:"Channel or event disabled",event_expired:"Event expired",schedule_changed:"Schedule or status changed",
  admission_cancelled:"Admission cancelled",consent_unavailable:"Consent unavailable or withdrawn",recipient_unavailable:"Recipient unavailable",
  template_disabled:"Template disabled or unavailable",template_language_unavailable:"Template unavailable in the preferred language",
  interrupted_attempt:"Worker interrupted after preparation",lease_expired_before_attempt:"A worker lease expired before preparation",
  provider_temporarily_unavailable:"Provider temporarily unavailable",provider_rejected:"Provider rejected the request",
  provider_reported_failure:"Provider reported a delivery failure",ambiguous_provider_response:"The provider outcome could not be determined",
  invalid_provider_response:"Provider response could not be verified",provider_not_configured:"Provider credentials are unavailable",
  delivery_disabled:"External delivery disabled",test_recipient_not_allowed:"Recipient is outside the test allowlist",
  missing_template_variables:"A required template variable is unavailable",eligibility_changed:"Consent, template or recipient changed",
  template_check_unavailable:"Provider template check temporarily unavailable",template_check_failed:"Provider template check failed",
  template_not_approved:"The Meta template or its variable mapping is unapproved",
};
const reason=(code:string|null) => code ? codes[code] ?? "Delivery status updated" : "—";

export async function DeliveryHistory({ params,zone }: Readonly<{params:Record<string,unknown>;zone:string}>) {
  const {db}=await requireCmsAdmin();
  const channel=notificationChannelSchema.safeParse(params.channel).data;
  const status=notificationStatusSchema.safeParse(params.delivery_status).data;
  const reference=z.string().trim().max(64).regex(/^[A-Za-z0-9-]+$/).safeParse(params.reference).data;
  const id=z.uuid().safeParse(params.delivery).data;
  const page=typeof params.delivery_page==="string" && /^\d{1,4}$/.test(params.delivery_page) ? Math.max(1,Number(params.delivery_page)) : 1;
  let query=db.from("notification_outbox").select("*",{count:"exact"});
  if (id) query=query.eq("id",id);
  else {
    if (channel) query=query.eq("channel",channel);
    if (status) query=query.eq("status",status);
    if (reference) query=query.ilike("reference","%"+reference+"%");
  }
  const [delivery,detail]=await Promise.all([
    query.order("created_at",{ascending:false}).order("id").range((page-1)*15,page*15-1),
    id ? db.from("notification_delivery_logs").select("*").eq("outbox_id",id).order("created_at",{ascending:false}).limit(50) : null,
  ]);
  function href(next:number) {
    const args=new URLSearchParams({delivery_page:String(next)});
    if (channel) args.set("channel",channel);
    if (status) args.set("delivery_status",status);
    if (reference) args.set("reference",reference);
    return "/admin/notifications?"+args+"#delivery-history";
  }
  return <section aria-labelledby="delivery-history" className="mt-8 space-y-4">
    <h2 className="font-display text-2xl text-inverse" id="delivery-history">Delivery history</h2>
    <form action="/admin/notifications#delivery-history" className="grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4" role="search">
      <Input defaultValue={reference} label="Related reference" maxLength={64} name="reference" type="search" />
      <Select defaultValue={channel ?? ""} label="Delivery channel" name="channel"><option value="">All channels</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option></Select>
      <Select defaultValue={status ?? ""} label="Delivery status" name="delivery_status"><option value="">All statuses</option>
        {Object.entries(notificationStatuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select>
      <div className="flex flex-wrap gap-2"><Button type="submit" variant="outline">Filter deliveries</Button>
        {id && <ButtonLink href="/admin/notifications#delivery-history" variant="ghost">Show all deliveries</ButtonLink>}</div>
    </form>
    {delivery.error ? <EmptyState title="Delivery history unavailable" description="Reload the notification centre and try again." /> : delivery.data.length
      ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {delivery.data.map(row=><li className="space-y-3 p-4 [overflow-wrap:anywhere]" key={row.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="font-semibold">{notificationEvents[row.event_type]}</h3><p className="text-sm text-muted">{row.reference ?? row.id}</p></div>
            <Badge tone={row.status==="delivered" && !row.simulated ? "rose" : "neutral"}>{row.simulated ? "Simulated · " : ""}{notificationStatuses[row.status]}</Badge>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="font-semibold">Channel</dt><dd>{row.channel==="email" ? "Email" : "WhatsApp"}</dd></div>
            <div><dt className="font-semibold">Recipient</dt><dd>{row.masked_recipient ?? "—"}</dd></div>
            <div><dt className="font-semibold">Provider</dt><dd>{row.provider ?? "—"}</dd></div>
            <div><dt className="font-semibold">Attempts</dt><dd>{row.attempt_count}</dd></div>
            <div><dt className="font-semibold">Created</dt><dd>{bookingTimestamp(row.created_at,zone)}</dd></div>
            <div><dt className="font-semibold">Last attempt</dt><dd>{row.last_attempt_at ? bookingTimestamp(row.last_attempt_at,zone) : "—"}</dd></div>
            {row.failure_code && <div><dt className="font-semibold">Reason</dt><dd>{reason(row.failure_code)}</dd></div>}
          </dl>
          {id ? <div className="space-y-2 rounded-lg border border-line p-3 text-sm">
            <p><strong>Notification reference</strong> {row.id}</p>
            {detail?.error ? <p role="alert">Delivery details are unavailable.</p> : <ol className="space-y-2">
              {detail?.data?.map(log=><li key={log.id}>{bookingTimestamp(log.created_at,zone)} · {notificationStatuses[log.status]}{log.code ? " · "+reason(log.code) : ""}</li>)}
            </ol>}
          </div> : <ButtonLink href={"/admin/notifications?delivery="+row.id+"#delivery-history"} size="sm" variant="outline">View delivery details</ButtonLink>}
          {row.status==="failed" && !row.manual_retry_used && !row.simulated && ["provider_temporarily_unavailable","template_check_unavailable"].includes(row.failure_code ?? "")
            && <RetryDelivery id={row.id} />}
        </li>)}
      </ul> : <EmptyState title="No matching deliveries" description="Queue and provider states will appear here when external channels process events." />}
    {!id && (page>1 || page*15<(delivery.count ?? 0)) && <nav aria-label="Delivery pages" className="flex flex-wrap gap-2">
      {page>1 && <ButtonLink href={href(page-1)} size="sm" variant="outline">Previous delivery page</ButtonLink>}
      {page*15<(delivery.count ?? 0) && <ButtonLink href={href(page+1)} size="sm" variant="outline">Next delivery page</ButtonLink>}
    </nav>}
  </section>;
}
