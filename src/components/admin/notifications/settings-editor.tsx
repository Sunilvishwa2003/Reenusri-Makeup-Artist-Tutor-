"use client";

import { startTransition,useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { saveNotificationSettings,verifyNotificationProvider } from "@/lib/notifications/settings-actions";
import { notificationEvents,type NotificationChannel,type NotificationSettings,type ProviderCheckStatus } from "@/types/notification";

const providerLabels:Record<ProviderCheckStatus,string>={unconfigured:"Not configured",unverified:"Configured but unverified",verified:"Verified",error:"Error"};

export function ProviderChecks({ statuses, mode }: Readonly<{statuses:Record<NotificationChannel,ProviderCheckStatus>;mode:string}>) {
  const [result,submit,pending]=useActionState(verifyNotificationProvider,{});
  return <section aria-labelledby="notification-providers" className="mb-6 space-y-3 rounded-xl border border-line bg-surface p-4">
    <h2 className="font-display text-2xl text-inverse" id="notification-providers">Provider configuration</h2>
    <p className="text-sm text-muted">Processing mode <strong>{mode}</strong></p>
    <form action={submit} className="grid gap-3 sm:grid-cols-2">
      {(["email","whatsapp"] as const).map(channel=><div className="rounded-lg border border-line p-3" key={channel}>
        <p className="font-semibold">{channel==="email" ? "Resend email" : "WhatsApp Business"}</p>
        <p className="my-2 text-sm text-muted">{providerLabels[statuses[channel]]}</p>
        <Button disabled={pending || statuses[channel]==="unconfigured" || mode==="mock"} name="channel" size="sm" type="submit" value={channel} variant="outline">Verify {channel==="email" ? "email" : "WhatsApp"}</Button>
      </div>)}
    </form>
    {result.message && <p className="text-sm" role="status">{result.message}</p>}
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
  </section>;
}

export function NotificationSettingsEditor({ settings, recipients }: Readonly<{
  settings:Omit<NotificationSettings,"provider_checks">; recipients: {id:string;display_name:string}[];
}>) {
  const [result,submit,pending]=useActionState(saveNotificationSettings.bind(null,settings.updated_at),{});
  return <section aria-labelledby="notification-preferences" className="mb-6 rounded-xl border border-line bg-surface p-4">
    <h2 className="mb-4 font-display text-2xl text-inverse" id="notification-preferences">Channels and reminder timing</h2>
    <form action={submit} className="grid gap-4 sm:grid-cols-2" onSubmit={event=>{
      event.preventDefault();
      const data=new FormData(event.currentTarget);
      if (!pending) startTransition(()=>submit(data));
    }}>
      <fieldset className="min-w-0 rounded-lg border border-line px-3 py-2 sm:col-span-2">
        <legend className="px-1 font-semibold">Delivery channels</legend>
        {[["email_enabled","Email"],["whatsapp_enabled","WhatsApp"],["in_app_enabled","In-app inbox"],["failure_alerts","In-app delivery failure alerts"]].map(([key,label])=>
          <label className="flex min-h-11 items-center gap-3 text-sm" key={key}><input className="size-4 accent-action" defaultChecked={Boolean(settings[key as keyof typeof settings])} name={key} type="checkbox" />{label}</label>)}
      </fieldset>
      <fieldset className="min-w-0 rounded-lg border border-line px-3 py-2">
        <legend className="px-1 font-semibold">Enabled events</legend>
        {Object.entries(notificationEvents).map(([key,label])=><label className="flex min-h-11 items-center gap-3 text-sm" key={key}>
          <input className="size-4 accent-action" defaultChecked={!settings.disabled_events.some(event=>event===key)} name="enabled_events" type="checkbox" value={key} />{label}</label>)}
      </fieldset>
      <fieldset className="min-w-0 rounded-lg border border-line px-3 py-2">
        <legend className="px-1 font-semibold">Administrator recipients</legend>
        <p className="mb-2 text-sm text-muted">Selected active administrators receive configured inbox and email alerts. With no selection, new in-app alerts go to all active administrators.</p>
        {recipients.map(item=><label className="flex min-h-11 items-center gap-3 text-sm [overflow-wrap:anywhere]" key={item.id}>
          <input className="size-4 shrink-0 accent-action" defaultChecked={settings.admin_recipients.includes(item.id)} name="admin_recipients" type="checkbox" value={item.id} />{item.display_name}</label>)}
      </fieldset>
      <Input defaultValue={settings.appointment_hours.join(", ")} description="Enter hours separated by commas. Leave blank to pause appointment reminders." label="Appointment reminder hours" maxLength={40} name="appointment_hours" />
      <Input defaultValue={settings.course_hours.join(", ")} description="Enter hours separated by commas. Leave blank to pause course reminders." label="Course reminder hours" maxLength={40} name="course_hours" />
      <Input defaultValue={settings.course_anchor.slice(0,5)} description="Scheduling anchor for a course batch whose start is recorded as a date." label="Course reminder anchor time" name="course_anchor" required type="time" />
      <Input defaultValue={settings.preferred_language} description="For example en or en_US. Use the exact language configured in Meta." label="Preferred language" maxLength={6} name="preferred_language" required />
      <Input defaultValue={settings.retry_limit} label="Automatic attempt limit" max={5} min={1} name="retry_limit" required type="number" />
      <Input defaultValue={settings.retention_days} description="Retention applies to notification history and delivery observations." label="Retention days" max={730} min={30} name="retention_days" required type="number" />
      <div className="space-y-2 sm:col-span-2">
        {result.message && <p className="text-sm" role="status">{result.message}</p>}
        {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
        <Button disabled={pending} type="submit">{pending ? "Saving…" : "Save notification settings"}</Button>
      </div>
    </form>
  </section>;
}
