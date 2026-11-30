import { CmsHeading } from "@/components/admin/cms/page-heading";
import { NotificationSettingsEditor,ProviderChecks } from "@/components/admin/notifications/settings-editor";
import { TemplateEditor } from "@/components/admin/notifications/template-editor";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input,Select } from "@/components/ui/form-field";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoSelected } from "@/lib/deployment-env";
import { bookingTimestamp } from "@/lib/bookings/time";
import { notificationMode,providerStatus } from "@/lib/notifications/config";
import { adminEmailEvents,defaultTemplate } from "@/lib/notifications/templates";
import { notificationAudienceSchema,notificationChannelSchema,notificationEventSchema,notificationLanguage } from "@/lib/validation/notification";
import { notificationEvents } from "@/types/notification";

export default async function NotificationSettingsPage({ searchParams }: {searchParams:Promise<Record<string,unknown>>}) {
  const {db}=await requireCmsAdmin();
  if (mongoSelected()) return <>
    <CmsHeading parent={{label:"Notifications",href:"/admin/notifications"}} title="Notification settings" />
    <EmptyState title="In-app notifications enabled" description="New bookings and enquiries appear in the admin inbox. Email and WhatsApp delivery are disabled for the MongoDB CMS." />
  </>;
  const params=await searchParams;
  const [settings,team,site]=await Promise.all([
    db.from("notification_settings").select("*").maybeSingle(),
    db.from("admin_profiles").select("id,display_name").eq("is_active",true).order("display_name").limit(100),
    db.from("site_settings").select("booking_timezone").maybeSingle(),
  ]);
  if (settings.error || !settings.data || team.error) return <><CmsHeading title="Notification settings" /><EmptyState title="Settings unavailable" description="Reload the page before making changes." /></>;
  const {provider_checks,...editable}=settings.data;
  const event=notificationEventSchema.safeParse(params.event).data ?? "booking_requested";
  const requestedAudience=notificationAudienceSchema.safeParse(params.audience).data ?? "customer";
  const channel=notificationChannelSchema.safeParse(params.channel).data ?? "email";
  const audience=requestedAudience==="admin" && channel==="email" && adminEmailEvents.includes(event) ? "admin" : "customer";
  const language=notificationLanguage.safeParse(params.language).data ?? editable.preferred_language;
  const current=await db.from("notification_templates").select("*").eq("event_type",event)
    .eq("audience",audience).eq("channel",channel).eq("language",language).maybeSingle();
  const base=defaultTemplate(event,audience,channel);
  const template=current.data ?? {...base,event_type:event,audience,channel,language,enabled:base.enabled && language.split("_")[0]==="en",updated_at:null};
  return <>
    <CmsHeading parent={{label:"Notifications",href:"/admin/notifications"}} title="Notification settings" />
    <ProviderChecks mode={notificationMode()} statuses={{email:providerStatus("email",provider_checks),whatsapp:providerStatus("whatsapp",provider_checks)}} />
    <NotificationSettingsEditor recipients={team.data} settings={editable} />
    <section aria-labelledby="message-templates" className="rounded-xl border border-line bg-surface p-4">
      <h2 className="font-display text-2xl text-inverse" id="message-templates">Message templates</h2>
      <form action="/admin/settings/notifications#message-templates" className="my-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search">
        <Select defaultValue={event} label="Template event" name="event">{Object.entries(notificationEvents).map(([key,label])=><option value={key} key={key}>{label}</option>)}</Select>
        <Select defaultValue={audience} description="Admin email alerts support new bookings and enquiries." label="Template audience" name="audience"><option value="customer">Customer</option><option value="admin">Administrator</option></Select>
        <Select defaultValue={channel} label="Template channel" name="channel"><option value="email">Email</option><option value="whatsapp">WhatsApp</option></Select>
        <Input defaultValue={language} label="Template language" maxLength={6} name="language" />
        <Button className="justify-self-start" type="submit" variant="outline">Load template</Button>
      </form>
      {current.error ? <EmptyState title="Template unavailable" description="Reload the selected template before editing." /> : <>
        <p className="mb-3 text-sm text-muted">{current.data ? "Last modified " + bookingTimestamp(current.data.updated_at,site.data?.booking_timezone ?? "Asia/Kolkata") : "Default template"}</p>
        <TemplateEditor key={[event,audience,channel,language,template.updated_at].join(":")} template={template} />
      </>}
    </section>
  </>;
}
