export function CommunicationPreferences({ topic, reminders = false }: Readonly<{ topic:string; reminders?:boolean }>) {
  return <fieldset className="min-w-0 space-y-2 rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2">
    <legend className="px-1 font-semibold">Communication preferences (optional)</legend>
    <label className="flex min-h-11 items-center gap-3">
      <input className="size-4 shrink-0 accent-action" name="updates_email" type="checkbox" />
      Email me about {topic}.
    </label>
    <label className="flex min-h-11 items-center gap-3">
      <input className="size-4 shrink-0 accent-action" name="updates_whatsapp" type="checkbox" />
      Send me WhatsApp updates about {topic}.
    </label>
    <p className="text-muted">Use a mobile number with + and the country code for WhatsApp updates.</p>
    {reminders && <label className="flex min-h-11 items-center gap-3">
      <input className="size-4 shrink-0 accent-action" name="updates_reminders" type="checkbox" />
      Include reminders through my selected channels.
    </label>}
  </fieldset>;
}
