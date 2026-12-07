"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { CommunicationPreferences } from "@/components/sections/notifications/communication-preferences";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { submitCourseEnquiry, type EnquiryResult } from "@/lib/courses/enquiry-actions";
import { batchDateLabel } from "@/lib/courses/display";
import { trainingModes, type PublicBatch } from "@reenusri/shared/types/course";

interface Option { id: string; slug: string; title: string }
interface Props { courses: Option[]; batches: PublicBatch[]; course?: string; batch?: string; request: string }

export function CourseEnquiryForm({ courses, batches, course, batch, request }: Readonly<Props>) {
  const [selected, select] = useState(course ?? "");
  const [preferredBatch, selectBatch] = useState(batch ?? "");
  const [result, submit, pending] = useActionState<EnquiryResult, FormData>(submitCourseEnquiry, {});
  const options = batches.filter(item => item.can_enquire && item.course_slug === selected);
  const errors = result.fields ?? {};
  if (result.reference) return <div aria-live="polite" className="space-y-3 rounded-xl border border-line bg-surface p-5" role="status">
    <h3 className="font-display text-2xl text-inverse">Enquiry received</h3>
    <p>Reference number <strong className="break-all">{result.reference}</strong></p>
    <p className="text-muted">The academy will respond about your enquiry. A seat is reserved only after admission is confirmed.</p>
  </div>;

  return <form action={submit} className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-6"
    onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      startTransition(() => submit(form));
    }}>
    <input name="request" type="hidden" value={request} />
    <div aria-hidden="true" className="hidden"><input autoComplete="off" name="website" tabIndex={-1} /></div>
    <Input autoComplete="name" error={errors.name} label="Full name" maxLength={100} name="name" required />
    <Input autoComplete="tel" error={errors.phone} label="Mobile number" maxLength={30} name="phone" required type="tel" />
    <Input autoComplete="email" error={errors.email} label="Email (optional)" maxLength={254} name="email" type="email" />
    <Select error={errors.course} label="Selected course" name="course" required value={selected}
      onChange={event => { select(event.target.value); selectBatch(""); }}>
      <option value="">Choose a course</option>
      {courses.map(item => <option key={item.id} value={item.slug}>{item.title}</option>)}
    </Select>
    <Select description={selected && !options.length ? "You can ask about future batches." : undefined} disabled={!options.length}
      error={errors.batch} label="Preferred batch (optional)" name="batch" value={preferredBatch} onChange={event => selectBatch(event.target.value)}>
      <option value="">No preference</option>
      {options.map(item => <option key={item.id} value={item.id}>{item.title} · {batchDateLabel(item)}</option>)}
    </Select>
    <Select error={errors.mode} label="Preferred training mode (optional)" name="mode">
      <option value="">No preference</option>
      {Object.entries(trainingModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </Select>
    <Textarea error={errors.experience} fieldClassName="sm:col-span-2" label="Current makeup experience (optional)" maxLength={1000} name="experience" rows={3} />
    <Textarea error={errors.message} fieldClassName="sm:col-span-2" label="Message (optional)" maxLength={2000} name="message" rows={3} />
    <div className="grid gap-1 sm:col-span-2">
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input aria-describedby={errors.consent ? "course-consent-error" : undefined} className="mt-1 size-4 shrink-0 accent-action" name="consent" required type="checkbox" />
        I agree that the academy may use my details to respond and manage my admission enquiry.
      </label>
      {errors.consent && <p className="text-sm text-error" id="course-consent-error" role="alert">{errors.consent}</p>}
      <p className="text-sm text-muted">Submitting this form sends an enquiry. The academy will contact you before confirming a seat.</p>
    </div>
    <CommunicationPreferences reminders topic="this course enquiry and any confirmed admission" />
    <div className="space-y-3 sm:col-span-2">
      {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
      <Button disabled={pending} type="submit">{pending ? "Sending…" : "Send course enquiry"}</Button>
    </div>
  </form>;
}
