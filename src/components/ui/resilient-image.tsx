"use client";

import Image, { type ImageProps } from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";

/** Image preview with a neutral fallback when the media cannot be delivered. */
export function ResilientImage({ alt, src, onError, ...props }: Readonly<ImageProps>) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const key = typeof src === "string" ? src : "default" in src ? src.default.src : src.src;
  if (failedSource === key) return <span aria-label={alt ? `${alt} (image unavailable)` : undefined} aria-hidden={alt ? undefined : true} role={alt ? "img" : undefined}
    className="absolute inset-0 grid place-items-center bg-secondary/30 text-muted"><ImageOff aria-hidden="true" size={28} /></span>;
  return <Image {...props} alt={alt} src={src} onError={event => { setFailedSource(key); onError?.(event); }} />;
}
