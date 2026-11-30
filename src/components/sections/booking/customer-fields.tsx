import { Input } from "@/components/ui/form-field";

export interface CustomerDefaults { name?: string; phone?: string; email?: string }

export function CustomerFields({ errors, defaults }: Readonly<{ errors: Record<string, string>; defaults?: CustomerDefaults }>) {
  return <>
    <Input autoComplete="name" defaultValue={defaults?.name} error={errors.customer_name} label="Full name" maxLength={100} name="customer_name" />
    <Input autoComplete="tel" defaultValue={defaults?.phone} error={errors.customer_phone} label="Mobile number" maxLength={30} name="customer_phone" type="tel" />
    <Input autoComplete="email" defaultValue={defaults?.email} error={errors.customer_email} label="Email address (optional)" maxLength={254} name="customer_email" type="email" />
  </>;
}

export function ConsentField({ id, message, notice, error }: Readonly<{ id: string; message: string; notice?: string | null; error?: string }>) {
  return <div className="space-y-2 sm:col-span-2">
    <label className="flex min-h-11 items-start gap-3 text-sm">
      <input aria-describedby={error ? id : undefined} aria-invalid={Boolean(error)} className="mt-1 size-4 shrink-0 accent-action" name="consent" type="checkbox" />
      {message}
    </label>
    {notice && <p className="text-sm whitespace-pre-line text-muted [overflow-wrap:anywhere]">{notice}</p>}
    {error && <p className="text-sm text-error" id={id} role="alert">{error}</p>}
  </div>;
}

export function RequestFields({ request }: Readonly<{ request: string }>) {
  return <>
    <input name="request_key" type="hidden" value={request} />
    <div aria-hidden="true" className="hidden"><input autoComplete="off" name="website" tabIndex={-1} /></div>
  </>;
}
