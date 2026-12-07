"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { submitBooking, type OfflineContext } from "@/lib/bookings/actions";
import { formatServicePrice } from "@/lib/service-catalog";
import { bookingCustomerStep, bookingEventStep, bookingInput, bookingServiceStep, offlineSource, readBookingForm, type BookingInput } from "@reenusri/shared/lib/validation/booking";
import { offlineSources, type BookingArtistOption, type BookingServiceOption } from "@reenusri/shared/types/booking";
import { ConsentField, CustomerFields, RequestFields, type CustomerDefaults } from "./customer-fields";
import { BookingReview, BookingSuccess } from "./booking-review";
import { CommunicationPreferences } from "@/components/sections/notifications/communication-preferences";

const steps = ["Services", "Event details", "Customer details", "Review"];
const stepSchemas = [bookingServiceStep, bookingEventStep, bookingCustomerStep];

interface BookingFormProps {
  services: BookingServiceOption[]; artists: BookingArtistOption[]; events: string[]; today: string; request: string;
  initialService?: string; initialArtist?: string; defaults?: CustomerDefaults & { requirements?: string };
  whatsapp?: string | null; notice?: string | null; offline?: OfflineContext;
}

export function BookingForm({ services, artists, events, today, request, initialService, initialArtist, defaults, whatsapp, notice, offline }: Readonly<BookingFormProps>) {
  const [selected, setSelected] = useState<string[]>(initialService ? [initialService] : []);
  const [artist, setArtist] = useState(initialArtist ?? "");
  const [step, setStep] = useState(0);
  const [submitted, submit, pending] = useActionState(submitBooking.bind(null, offline ?? null), {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] = useState<BookingInput>();
  const heading = useRef<HTMLHeadingElement>(null);
  const requestedFocus = useRef(false);
  const eligible = artists.filter(item => selected.every(id => item.serviceIds.includes(id)));
  const currentArtist = eligible.some(item => item.id === artist) ? artist : "";
  const issues = { ...submitted.fields, ...errors };

  useEffect(() => {
    if (requestedFocus.current || submitted.reference) heading.current?.focus();
  }, [step, submitted.reference]);

  function displayStep(index: number) {
    requestedFocus.current = true;
    setErrors({});
    setStep(index);
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const values = readBookingForm(form);
    const validation = (stepSchemas[step] ?? bookingInput).safeParse(values);
    if (!validation.success) {
      setErrors(Object.fromEntries(validation.error.issues.map(issue => [String(issue.path[0]),
        issue.message.startsWith("Invalid") || issue.message.startsWith("Too ") ? "Enter a valid value." : issue.message])));
      return;
    }
    const eventDate = form.get("event_date");
    if (step === 1 && typeof eventDate === "string" && eventDate < today) {
      setErrors({ event_date: "Choose today or a future date." });
      return;
    }
    if (step === 2 && !offline && form.get("consent") !== "on") {
      setErrors({ consent: "Confirm that we may use your details for this request." });
      return;
    }
    if (step === 2 && offline && !offlineSource.safeParse(form.get("booking_source")).success) {
      setErrors({ booking_source: "Choose the source of this booking." });
      return;
    }
    if (step === 2) {
      const full = bookingInput.safeParse(values);
      if (!full.success) return;
      setReview(full.data);
    }
    if (step < 3) displayStep(step + 1);
    else startTransition(() => submit(form));
  }

  if (submitted.reference) return <BookingSuccess headingRef={heading} reference={submitted.reference} whatsapp={whatsapp} />;

  return <form action={submit} className="max-w-5xl min-w-0 space-y-6 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:p-6" noValidate onSubmit={advance}>
    <RequestFields request={request} />
    <ol aria-label="Booking progress" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((label, index) => <li aria-current={step === index ? "step" : undefined} className={"rounded-lg border border-line p-2.5 text-sm transition-colors motion-reduce:transition-none " + (step === index ? "bg-secondary font-semibold text-inverse" : "text-muted")} key={label}><span className={`me-1 ${step === index ? "text-inverse" : "text-action"}`}>{index + 1}.</span>{label}</li>)}
    </ol>
    <h2 className="font-display text-3xl text-inverse" ref={heading} tabIndex={-1}>{steps[step]}</h2>
    <div hidden={step !== 0}>
      <fieldset aria-describedby={issues.service_ids ? "booking-services-error" : undefined} className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Select one or more services</legend>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(service => <label className="flex min-h-16 min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-action has-[:checked]:bg-secondary/30" key={service.id}>
            <input aria-label={service.name} checked={selected.includes(service.id)} className="mt-1 size-4 shrink-0 accent-action" name="service_ids"
              onChange={event => {
                const ids = event.currentTarget.checked ? [...selected, service.id] : selected.filter(id => id !== service.id);
                setSelected(ids);
                if (!artists.some(item => item.id === artist && ids.every(id => item.serviceIds.includes(id)))) setArtist("");
              }} type="checkbox" value={service.id} />
            {service.coverImage && <Image alt={service.coverImage.alt} className="size-12 shrink-0 rounded-md object-cover sm:size-14"
              height={56} referrerPolicy="no-referrer" src={service.coverImage.src} unoptimized width={56} />}
            <span className="grid min-w-0 flex-1 gap-1 [overflow-wrap:anywhere]">
              <span className="text-sm font-semibold">{service.name}</span>
              <span className="text-sm text-muted">{formatServicePrice(service, true)}</span>
            </span>
          </label>)}
        </div>
        {issues.service_ids && <p className="mb-4 text-sm text-error" id="booking-services-error" role="alert">{issues.service_ids}</p>}
      </fieldset>
      <Select description={selected.length > 0 && !eligible.length ? "The team can review an artist assignment for your request." : "Available choices offer every selected service."}
        error={issues.preferred_artist_id} label="Preferred artist" name="preferred_artist_id" onChange={event => setArtist(event.target.value)} value={currentArtist}>
        <option value="">No preference</option>
        {eligible.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select>
    </div>
    <div hidden={step !== 1}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select error={issues.event_type} label="Event type" name="event_type"><option value="">Choose an event type</option>
          {events.map(event => <option key={event}>{event}</option>)}</Select>
        <Input error={issues.event_date} label="Event date" min={today} name="event_date" type="date" />
        <Input error={issues.preferred_start_time} label="Preferred makeup start time (optional)" name="preferred_start_time" type="time" />
        <Input error={issues.number_of_people} label="Number of people" min={1} max={100} name="number_of_people" type="number" />
        <Input error={issues.event_location} label="City or area" maxLength={160} name="event_location" />
        <Textarea error={issues.venue_address} label="Venue address (optional)" maxLength={500} name="venue_address" rows={2} />
      </div>
    </div>
    <div hidden={step !== 2}>
      <div className="grid gap-4 sm:grid-cols-2">
        <CustomerFields defaults={defaults} errors={issues} />
        {offline && <Select error={issues.booking_source} label="Booking source" name="booking_source"><option value="">Choose the source</option>
          {Object.entries(offlineSources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>}
        <Textarea defaultValue={defaults?.requirements} error={issues.customer_requirements} fieldClassName="sm:col-span-2" label="Additional event or makeup requirements (optional)"
          maxLength={3000} name="customer_requirements" rows={4} />
        <ConsentField error={issues.consent} id="booking-consent-error" message={offline ? "I have verified and recorded the customer’s consent for this booking (optional)." : "I agree that the team may use my details to respond to and manage this booking request."} notice={offline ? undefined : notice} />
        {!offline && <CommunicationPreferences reminders topic="this booking" />}
      </div>
    </div>
    {step === 3 && review && <BookingReview artists={artists} request={review} services={services} />}
    {((step === 3 && submitted.error) || Object.keys(errors).length > 0) && <p className="form-feedback text-sm font-semibold text-error" role="alert">{step === 3 && submitted.error ? submitted.error : "Review the highlighted fields before continuing."}</p>}
    <div className="flex flex-wrap gap-3">
      {step > 0 && <Button disabled={pending} onClick={() => displayStep(step - 1)} variant="outline">Back</Button>}
      <Button disabled={pending} type="submit">{pending ? "Saving…" : step === 3 ? offline ? "Create booking request" : "Submit booking request" : "Continue"}</Button>
    </div>
  </form>;
}
