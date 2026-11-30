"use client";

import Image from "next/image";
import { useState } from "react";
import { siteName } from "@/lib/site";

export function BrandLogo({ businessName, logo, compact = false }: Readonly<{ businessName: string; logo?: { src: string; alt: string }; compact?: boolean }>) {
  const [failed, setFailed] = useState<string | null>(null);
  if (logo && failed !== logo.src) return <Image alt="" className="h-auto max-h-11 w-auto max-w-full object-contain min-[375px]:max-w-36 sm:max-w-48"
    height={44} onError={() => setFailed(logo.src)} src={logo.src} unoptimized width={160} />;
  if (compact) return <span>{businessName}</span>;
  return businessName === siteName ? <>
    <span className="block font-display text-3xl leading-none tracking-tight">Reenusri</span>
    <span className="mt-1 block text-xs font-medium tracking-[0.11em] text-muted uppercase">Makeup Artist &amp; Tutor</span>
  </> : <span className="block max-w-48 font-display text-xl leading-tight [overflow-wrap:anywhere] sm:text-2xl">{businessName}</span>;
}
