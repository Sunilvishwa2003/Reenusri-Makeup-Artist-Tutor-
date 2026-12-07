"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { saveBooking } from "@/lib/bookings/actions";
import { bookingStatuses, bookingTransitions } from "@reenusri/shared/types/booking";
import type { Rows } from "@reenusri/shared/types/database";

type BookingEditorValues = Pick<Rows["bookings"], "id" | "updated_at" | "status" | "event_date" | "assigned_artist_id" | "final_amount_inr" | "admin_notes">;

export function BookingStatusEditor({ booking, artists, start, end, timezone }: Readonly<{
  booking: BookingEditorValues; artists: { id: string; title: string }[]; start: string | undefined; end: string | undefined; timezone: string;
}>) {
  const [status, setStatus] = useState(booking.status);
  const [result, submit, pending] = useActionState(saveBooking.bind(null, booking.id, booking.updated_at, booking.status), {});
  const options = [booking.status, ...bookingTransitions[booking.status]];
  const changing = status !== booking.status;
  const readOnly = options.length === 1 || (booking.status === "confirmed" && status === "confirmed");
  const field = result.fields ?? {};
  return <form action={submit} className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-6"
    onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      if (!pending) startTransition(() => submit(data));
    }}>
    <h2 className="font-display text-2xl text-inverse sm:col-span-2">Schedule and manage booking</h2>
    <p className="text-sm text-muted sm:col-span-2">Times use {timezone}. Request a reschedule to move a confirmed appointment.</p>
    <Select error={field.status} label="Booking status" name="status" onChange={event => setStatus(event.target.value as typeof status)} value={status}>
      {options.map(item => <option key={item} value={item}>{bookingStatuses[item]}</option>)}</Select>
    {readOnly && <input name="assigned_artist_id" type="hidden" value={booking.assigned_artist_id ?? ""} />}
    <Select disabled={readOnly} defaultValue={booking.assigned_artist_id ?? ""} error={field.assigned_artist_id} label="Assigned artist" name="assigned_artist_id">
      <option value="">Unassigned</option>
      {artists.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </Select>
    <Input defaultValue={booking.event_date ?? ""} error={field.event_date} label="Event date" name="event_date" readOnly={readOnly} type="date" />
    <Input defaultValue={start} error={field.start_local} label="Appointment start" name="start_local" readOnly={readOnly} step={1} type="datetime-local" />
    <Input defaultValue={end} error={field.end_local} label="Appointment end" name="end_local" readOnly={readOnly} step={1} type="datetime-local" />
    <Input defaultValue={booking.final_amount_inr ?? ""} error={field.final_amount_inr} label="Final approved amount in INR" min={0} name="final_amount_inr" readOnly={options.length === 1} step="0.01" type="number" />
    <Textarea defaultValue={booking.admin_notes ?? ""} error={field.admin_notes} fieldClassName="sm:col-span-2" label="Private admin notes" maxLength={4000} name="admin_notes" rows={4} />
    {changing && <>
      <Input error={field.reason} fieldClassName="sm:col-span-2" label="Reason for status change" maxLength={500} name="reason" required={["reschedule_requested","cancelled","rejected"].includes(status)} />
      <label className="flex min-h-11 items-start gap-3 text-sm sm:col-span-2">
        <input className="mt-1 size-4 accent-action" name="approve_change" required type="checkbox" />
        Confirm this status change to {bookingStatuses[status].toLowerCase()}.
      </label>
    </>}
    <div className="space-y-2 sm:col-span-2">
      {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
      <Button disabled={pending} type="submit">{pending ? "Saving…" : "Save booking"}</Button>
    </div>
  </form>;
}
