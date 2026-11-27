import Link from "next/link";
import { PublicNavigation } from "@/components/layout/public-navigation";
import { Container } from "@/components/ui/container";

export function PublicHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <Container className="relative flex min-h-18 items-center justify-between gap-3 py-3">
        <Link className="shrink-0 text-inverse" href="/">
          <span className="block font-display text-3xl leading-none tracking-tight">Reenusri</span>
          <span className="mt-1 block text-xs font-medium tracking-[0.11em] text-muted uppercase">
            Makeup Artist &amp; Tutor
          </span>
          <span className="sr-only"> home</span>
        </Link>
        <PublicNavigation />
      </Container>
    </header>
  );
}
