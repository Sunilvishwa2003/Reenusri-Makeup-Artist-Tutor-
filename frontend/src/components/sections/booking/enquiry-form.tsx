"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { submitEnquiry } from "@/lib/bookings/actions";
import { enquiryTypes, type EnquiryType } from "@reenusri/shared/types/booking";
import { ConsentField, CustomerFields, RequestFields } from "./customer-fields";
import { CommunicationPreferences } from "@/components/sections/notifications/communication-preferences";

export function EnquiryForm({ services, service, type, request, notice }: Readonly<{
  services: { id: string; name: string }[]; service?: string; type: Exclude<EnquiryType, "course">; request: string; notice?: string | null;
}>) {
  const [result, submit, pending] = useActionState(submitEnquiry, {});
  const heading = useRef<HTMLHeadingElement>(null);
  const fields = result.fields ?? {};
  useEffect(() => { if (result.reference) heading.current?.focus(); }, [result.reference]);

  if (result.reference) return <div aria-live="polite" className="form-feedback space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-soft">
    <h2 className="font-display text-2xl text-inverse" ref={heading} tabIndex={-1}>Enquiry received</h2>
    <p>Reference <strong className="break-all">{result.reference}</strong></p>
    <p className="text-muted">Keep your reference for any follow-up with the team.</p>
  </div>;

  return <section aria-labelledby="customer-enquiry" className="space-y-4">
    <h2 className="font-display text-2xl text-inverse" id="customer-enquiry">Send an enquiry</h2>
    <form action={submit} className="grid min-w-0 gap-4 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2 sm:p-6" noValidate
      onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!pending) startTransition(() => submit(data));
      }}>
      <RequestFields request={request} />
      <CustomerFields errors={fields} />
      <Select defaultValue={type} error={fields.enquiry_type} label="Enquiry type" name="enquiry_type">
        {Object.entries(enquiryTypes).filter(([key]) => key !== "course").map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select>
      <Select defaultValue={service ?? ""} error={fields.service_id} label="Related makeup service (optional)" name="service_id">
        <option value="">No service selected</option>
        {services.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select>
      <Input error={fields.subject} label="Subject (optional)" maxLength={160} name="subject" />
      <Textarea error={fields.message} fieldClassName="sm:col-span-2" label="Message" maxLength={2000} name="message" rows={4} />
      <ConsentField error={fields.consent} id="enquiry-consent-error" message="I agree that the team may use my details to respond to this enquiry." notice={notice} />
      <CommunicationPreferences topic="this enquiry" />
      <div className="space-y-2 sm:col-span-2">
        {result.error && <p className="form-feedback text-sm text-error" role="alert">{result.error}</p>}
        <Button disabled={pending} type="submit">{pending ? "Sending…" : "Send enquiry"}</Button>
      </div>
    </form>
  </section>;
}
