"use client";

import Image from "next/image";
import { useState } from "react";
import { siteName } from "@/lib/site";

export function BrandLogo({ businessName, logo, mobileLogo, compact = false }: Readonly<{ businessName: string; logo?: { src: string; alt: string }; mobileLogo?: { src: string; alt: string }; compact?: boolean }>) {
  const [failed, setFailed] = useState<string | null>(null);
  if (logo && failed !== logo.src) return <span className="block">
    {mobileLogo && failed !== mobileLogo.src && <Image alt="" className="h-auto max-h-11 w-auto max-w-full object-contain sm:hidden"
      height={44} onError={() => setFailed(mobileLogo.src)} src={mobileLogo.src} unoptimized width={160} />}
    <Image alt="" className={["h-auto max-h-11 w-auto max-w-full object-contain min-[375px]:max-w-36 sm:max-w-48", mobileLogo && failed !== mobileLogo.src ? "hidden sm:block" : ""].filter(Boolean).join(" ")}
      height={44} onError={() => setFailed(logo.src)} src={logo.src} unoptimized width={160} />
  </span>;
  if (compact) return <span>{businessName}</span>;
  return businessName === siteName ? <>
    <span className="block font-display text-3xl leading-none tracking-tight">Reenusri</span>
    <span className="mt-1 block text-xs font-medium tracking-[0.11em] text-muted uppercase">Makeup Artist &amp; Tutor</span>
  </> : <span className="block max-w-48 font-display text-xl leading-tight [overflow-wrap:anywhere] sm:text-2xl">{businessName}</span>;
}
