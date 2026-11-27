import Link from "next/link";
import { Container } from "@/components/ui/container";
import { publicPages, siteName } from "@/lib/site";

const footerLinks = [publicPages.about, publicPages.courses, publicPages.testimonials, publicPages.contact];

export function PublicFooter({ hasFloatingContact = false }: Readonly<{ hasFloatingContact?: boolean }>) {
  return (
    <footer className="border-t border-line bg-surface">
      <Container className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pt-8 ${hasFloatingContact ? "pb-22" : "pb-8"}`}>
        <Link className="flex min-h-11 items-center font-display text-xl text-inverse hover:text-action" href="/">{siteName}</Link>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            {footerLinks.map(({ href, title }) => (
              <li key={href}>
                <Link
                  className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-action"
                  href={href}
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
