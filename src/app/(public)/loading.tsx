import { Container } from "@/components/ui/container";

export default function PublicLoading() {
  return <Container className="min-h-[50vh] py-16" role="status" aria-live="polite">
    <div className="h-3 w-24 animate-pulse rounded bg-line" aria-hidden="true" />
    <div className="mt-8 h-12 max-w-xl animate-pulse rounded bg-line" aria-hidden="true" />
    <div className="mt-5 h-5 max-w-2xl animate-pulse rounded bg-line" aria-hidden="true" />
    <span className="sr-only">Loading page</span>
  </Container>;
}
