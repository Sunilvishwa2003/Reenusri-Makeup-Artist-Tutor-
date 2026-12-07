"use client";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";

export default function PublicError({ reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  return <Container className="py-16" width="narrow">
    <EmptyState action={<Button onClick={reset}>Try again</Button>} description="Please try again in a moment." title="This page is temporarily unavailable" />
  </Container>;
}
