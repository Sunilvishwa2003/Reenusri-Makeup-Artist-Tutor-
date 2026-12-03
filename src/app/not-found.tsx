import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteName } from "@/lib/site";

export default function NotFound() {
  return <div className="grid min-h-[60dvh] place-items-center bg-background py-12">
    <Container className="w-full text-center" width="narrow">
      <Link className="font-display text-2xl text-inverse" href="/">{siteName}</Link>
      <div className="mx-auto mt-10 max-w-xl rounded-[2rem] border border-line bg-surface px-6 py-12 shadow-soft sm:px-12 sm:py-16">
        <Sparkles aria-hidden="true" className="mx-auto text-action" size={24} />
        <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-action uppercase">Page not found</p>
        <h1 className="mt-3 font-display text-4xl text-inverse sm:text-5xl">Let’s find your way back.</h1>
        <p className="mx-auto mt-4 max-w-sm leading-relaxed text-muted">The page you’re looking for is unavailable or may have moved.</p>
        <ButtonLink className="mt-7" href="/"><ArrowLeft aria-hidden="true" size={16} />Back to home</ButtonLink>
      </div>
    </Container>
  </div>;
}
