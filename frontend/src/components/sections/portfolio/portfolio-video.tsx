"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { portfolioMediaHref } from "./portfolio-media";
import type { PortfolioRow } from "@reenusri/shared/types/gallery";

export function PortfolioVideo({ item }: Readonly<{ item: PortfolioRow }>) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return failed ? <div className="flex min-h-40 flex-col items-center justify-center gap-4 p-4 text-center">
    <p role="alert">The video could not be loaded.</p>
    <Button onClick={() => { setAttempt(value => value + 1); setFailed(false); }} size="sm" variant="outline">Try video again</Button>
  </div> : <video aria-label={item.alt_text || item.title} className="mx-auto max-h-[58dvh] w-full bg-black object-contain"
    controls key={attempt} onError={() => setFailed(true)} playsInline poster={item.thumbnail_path ? portfolioMediaHref(item.thumbnail_path) : undefined}
    preload="metadata" src={`${portfolioMediaHref(item.storage_path)}${attempt ? `?retry=${attempt}` : ""}`} />;
}
