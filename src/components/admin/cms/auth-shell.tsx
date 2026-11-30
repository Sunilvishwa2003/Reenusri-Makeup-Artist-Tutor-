import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Sparkles } from "lucide-react";

export function AdminAuthShell({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-8 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 -left-32 size-80 rounded-full bg-secondary/40 blur-3xl" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-soft md:grid-cols-2">
        <div className="relative hidden min-h-[38rem] overflow-hidden bg-inverse md:block">
          <Image alt="" aria-hidden="true" className="object-cover opacity-65" fill priority sizes="50vw" src="/images/makeup-still-life.webp" />
          <div className="absolute inset-0 bg-gradient-to-t from-inverse via-inverse/30 to-inverse/10" />
          <div className="absolute inset-x-0 bottom-0 p-10 text-white lg:p-12">
            <Sparkles aria-hidden="true" className="mb-5 text-secondary" size={26} />
            <p className="text-xs font-semibold tracking-[0.2em] text-secondary uppercase">The beauty behind the scenes</p>
            <p className="mt-3 font-display text-4xl leading-tight lg:text-5xl">Your creative space,<br />beautifully organised.</p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">Manage your studio, bookings and website from one place.</p>
          </div>
        </div>
        <div className="flex flex-col justify-center px-6 py-10 sm:px-12 sm:py-14">
          <Link className="mb-10 inline-flex w-fit items-center gap-2 text-sm font-medium text-action hover:underline" href="/"><ArrowLeft aria-hidden="true" size={16} /> Back to website</Link>
          <p className="font-display text-3xl text-inverse">Reenusri</p>
          <p className="mt-1 text-xs font-semibold tracking-[0.18em] text-action uppercase">Makeup Artist &amp; Tutor</p>
          <section aria-labelledby="auth-title" className="mt-10">
            <h1 className="font-display text-4xl text-inverse" id="auth-title">{title}</h1>
            <p className="mt-3 mb-7 text-sm leading-relaxed text-muted">Welcome back. Sign in to manage your studio.</p>
            {children}
          </section>
          <p className="mt-10 border-t border-line pt-5 text-xs text-muted">Private access for authorised administrators.</p>
        </div>
      </div>
    </main>
  );
}
