import { Button } from "@/components/ui/button";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { revokeNotificationConsent } from "@/lib/notifications/inbox-actions";

export async function ConsentSummary({ kind,id }: Readonly<{kind:"booking"|"enquiry";id:string}>) {
  const {db}=await requireCmsAdmin();
  const response=await db.from("notification_consents").select("email_allowed,whatsapp_allowed,reminders_allowed,revoked_at")
    .eq(kind==="booking" ? "booking_id" : "enquiry_id",id).maybeSingle();
  if (response.error) return <p className="mb-4 text-sm text-muted">Communication preferences are temporarily unavailable.</p>;
  const consent=response.data;
  const modes=[consent?.email_allowed && "Email",consent?.whatsapp_allowed && "WhatsApp",consent?.reminders_allowed && "Reminders"].filter(Boolean);
  return <section aria-label="Communication preferences" className="mb-5 rounded-xl border border-line bg-surface p-4">
    <h2 className="font-display text-xl text-inverse">Communication preferences</h2>
    <p className="mt-2 text-sm text-muted">{consent?.revoked_at ? "Consent withdrawn" : modes.length ? modes.join(", ") : "No channel consent recorded"}</p>
    {consent && !consent.revoked_at && modes.length>0 && <form action={revokeNotificationConsent.bind(null,kind,id)} className="mt-2 flex flex-wrap items-center gap-3">
      <label className="flex min-h-11 items-center gap-2 text-sm"><input className="size-4 accent-action" name="confirm" required type="checkbox" /> Confirm customer withdrew consent</label>
      <Button size="sm" type="submit" variant="outline">Record withdrawal</Button>
    </form>}
  </section>;
}
