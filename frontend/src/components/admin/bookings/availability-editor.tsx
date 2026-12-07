"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { saveAvailability, saveBookingSettings } from "@/lib/bookings/actions";

export const weekdays = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

type AvailabilityValues = {
  id: string; version: string; artistId: string; day?: number; start: string; end: string;
  available?: boolean; effectiveFrom?: string | null; effectiveUntil?: string | null; reason?: string | null;
};

export function AvailabilityEditor({ kind, artists, artist, values, timezone }: Readonly<{
  kind: "hours" | "block"; artists: { id: string; title: string }[]; artist?: string; values?: AvailabilityValues; timezone: string;
}>) {
  const [result, submit, pending] = useActionState(saveAvailability.bind(null, kind, values?.id, values?.version), {});
  const fields = result.fields ?? {};
  return <form action={submit} className="grid min-w-0 gap-4 sm:grid-cols-2" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    if (!pending) startTransition(() => submit(data));
  }}>
    {values && <input name="artist_id" type="hidden" value={values.artistId} />}
    <Select defaultValue={values?.artistId ?? artist ?? ""} disabled={Boolean(values)} error={fields.artist_id}
      label="Artist" name={values ? undefined : "artist_id"} required={!values}>
      <option value="">Choose an artist</option>
      {artists.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select>
    {kind === "hours" ? <>
      <Select defaultValue={String(values?.day ?? 1)} error={fields.day_of_week} label="Day of week" name="day_of_week">
        {weekdays.map((day,index) => <option key={day} value={index}>{day}</option>)}</Select>
      <Input defaultValue={values?.start} error={fields.working_start} label="Working start" name="working_start" required type="time" />
      <Input defaultValue={values?.end} error={fields.working_end} label="Working end" name="working_end" required type="time" />
      <Input defaultValue={values?.effectiveFrom ?? undefined} error={fields.effective_from} label="Effective from (optional)" name="effective_from" type="date" />
      <Input defaultValue={values?.effectiveUntil ?? undefined} error={fields.effective_until} label="Effective through (optional)" name="effective_until" type="date" />
      <label className="flex min-h-11 items-start gap-3 text-sm sm:col-span-2">
        <input className="mt-1 size-4 accent-action" defaultChecked={values?.available ?? true} name="is_available" type="checkbox" />
        Available during these hours
      </label>
    </> : <>
      <Input defaultValue={values?.start} error={fields.start_local} label={"Block start (" + timezone + ")"} name="start_local" required step={1} type="datetime-local" />
      <Input defaultValue={values?.end} error={fields.end_local} label={"Block end (" + timezone + ")"} name="end_local" required step={1} type="datetime-local" />
      <Input defaultValue={values?.reason ?? undefined} error={fields.reason} label="Private reason (optional)" maxLength={500} name="reason" />
    </>}
    {result.error && <p className="text-sm text-error sm:col-span-2" role="alert">{result.error}</p>}
    <div className="flex flex-wrap gap-2 sm:col-span-2">
      <Button disabled={pending} type="submit">{pending ? "Saving…" : kind === "hours" ? "Save working hours" : "Save blocked period"}</Button>
      {values && <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm"><input className="size-4 accent-action" name="approve_remove" type="checkbox" /> Confirm removal</label>
        <Button disabled={pending} formNoValidate name="remove" type="submit" value="yes" variant="outline">Remove {kind === "hours" ? "rule" : "block"}</Button>
      </div>}
    </div>
  </form>;
}

export function BookingSettingsEditor({ version, settings }: Readonly<{
  version: string; settings: { zone: string; events: string[]; map: string | null; retention: number | null; notice: string | null };
}>) {
  const [result, submit, pending] = useActionState(saveBookingSettings.bind(null, version), {});
  const field = result.fields ?? {};
  return <form action={submit} className="grid min-w-0 gap-4 sm:grid-cols-2" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!pending) startTransition(() => submit(data));
  }}>
    <Input defaultValue={settings.zone} error={field.timezone} label="Business timezone" maxLength={80} name="timezone" required />
    <Input defaultValue={settings.retention ?? ""} description="Record the approved retention period. Review requests against this policy before any data changes."
      error={field.retention_days} label="Customer retention days (optional)" min={1} max={3650} name="retention_days" type="number" />
    <Textarea defaultValue={settings.events.join("\n")} description="One event type per line." error={field.event_types} label="Event types" maxLength={1700} name="event_types" required rows={4} />
    <Textarea defaultValue={settings.notice ?? ""} error={field.privacy_notice} label="Approved privacy wording (optional)" maxLength={2000} name="privacy_notice" rows={4} />
    <Input defaultValue={settings.map ?? ""} description="The contact page also requires an approved studio address." error={field.map_url}
      fieldClassName="sm:col-span-2" label="Approved map embed URL (optional)" maxLength={1500} name="map_url" type="url" />
    <div className="space-y-2 sm:col-span-2">
      {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
      <Button disabled={pending} type="submit">{pending ? "Saving…" : "Save booking settings"}</Button>
    </div>
  </form>;
}
