"use client";

import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { Button, ButtonLink } from "@/components/ui/button";
import { getServiceBookingHref } from "@/lib/booking-query";
import type { PortfolioRow } from "@reenusri/shared/types/gallery";
import { portfolioMediaHref } from "./portfolio-media";
import { PortfolioVideo } from "./portfolio-video";

interface Props {
  items: readonly PortfolioRow[];
  index: number;
  onStep: (direction: -1 | 1) => void;
  onClose: () => void;
  trigger: HTMLButtonElement | null;
}

export function PortfolioLightbox({ items, index, onStep, onClose, trigger }: Readonly<Props>) {
  const item = items[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<number | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const node = dialog.current;
    const body = document.body;
    const overflow = body.style.overflow;
    node?.showModal();
    close.current?.focus({ preventScroll: true });
    body.style.overflow = "hidden";
    return () => {
      node?.close();
      body.style.overflow = overflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [trigger]);

  function keyboard(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Tab") {
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], video[controls]"));
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && event.target === first && last && !(last instanceof HTMLVideoElement)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && event.target === last && first && !(last instanceof HTMLVideoElement)) {
        event.preventDefault();
        first.focus();
      }
    }
    if (!(event.target instanceof HTMLVideoElement) && items.length > 1 && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      onStep(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  return <dialog aria-describedby={item.description ? descriptionId : undefined} aria-labelledby={titleId} aria-modal="true"
    className="motion-menu-enter m-auto max-h-[calc(100dvh-1rem)] w-[min(56rem,calc(100%-1rem))] overflow-auto overscroll-contain rounded-2xl border border-line bg-surface text-text shadow-xl backdrop:bg-black/75 sm:max-h-[calc(100dvh-2rem)]"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} onKeyDown={keyboard} ref={dialog}>
    <div className="min-w-0">
      <header className="flex items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <p className="text-sm font-medium text-muted" aria-live="polite" role="status">{index + 1} of {items.length}</p>
        <Button aria-label="Close preview" onClick={onClose} ref={close} size="icon" variant="ghost"><X aria-hidden="true" size={23} /></Button>
      </header>
      <div className="bg-inverse text-background">
        {item.media_type === "video" ? <PortfolioVideo item={item} key={item.id} /> :
          <div className="relative min-h-42 touch-pan-y sm:min-h-56" style={{ height: "min(55dvh, 38rem)" }}
            onPointerDown={event => { touchStart.current = event.pointerType === "touch" ? event.clientX : null; }}
            onPointerUp={event => {
              const start = touchStart.current;
              touchStart.current = null;
              if (start !== null && items.length > 1 && Math.abs(event.clientX - start) > 45) onStep(event.clientX > start ? -1 : 1);
            }}>
            <Image alt={item.alt_text} className="object-contain" fill sizes="(min-width: 900px) 890px, 95vw" src={portfolioMediaHref(item.storage_path)} unoptimized />
          </div>}
      </div>
      <div className="space-y-3 px-4 pb-5 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl text-inverse [overflow-wrap:anywhere]" id={titleId}>{item.title}</h2>
            {item.description && <p className="mt-1 whitespace-pre-line text-sm text-muted [overflow-wrap:anywhere]" id={descriptionId}>{item.description}</p>}
          </div>
          {items.length > 1 && <div className="flex gap-2">
            <Button aria-label="Previous look" onClick={() => onStep(-1)} size="icon" variant="outline"><ChevronLeft aria-hidden="true" size={20} /></Button>
            <Button aria-label="Next look" onClick={() => onStep(1)} size="icon" variant="outline"><ChevronRight aria-hidden="true" size={20} /></Button>
          </div>}
        </div>
        <div className="flex flex-wrap gap-2">
          {item.service_slug && <ButtonLink href={`/services/${item.service_slug}`} onClick={onClose} prefetch={false} size="sm" variant="outline">{item.service_title ?? "View service"}</ButtonLink>}
          {item.artist_slug && <ButtonLink href={`/about#artist-${item.artist_slug}`} onClick={onClose} prefetch={false} size="sm" variant="outline">{item.artist_title ?? "View artist"}</ButtonLink>}
          {item.service_slug && item.service_bookable && <ButtonLink href={getServiceBookingHref(item.service_slug)} onClick={onClose} prefetch={false} size="sm">Book appointment</ButtonLink>}
        </div>
      </div>
    </div>
  </dialog>;
}
