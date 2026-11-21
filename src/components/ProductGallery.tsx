"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronRightIcon, CloseIcon, SearchIcon } from "@/components/icons";

export type GalleryImage = { src: string; alt: string };

/**
 * Product page photos: main picture + thumbnails. Desktop: hovering magnifies the spot under
 * the cursor. Click/tap opens a full-screen view where the photo can be zoomed (double-tap,
 * wheel, +/−) and dragged, with arrows between photos.
 */
export function ProductGallery({ images, overlay, empty }: { images: GalleryImage[]; overlay?: React.ReactNode; empty?: React.ReactNode }) {
  const t = useTranslations("gallery");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const current = images[active];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-3xl border border-line bg-white">
        {current ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setLens({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onMouseLeave={() => setLens(null)}
            className="group absolute inset-0 cursor-zoom-in"
            aria-label={t("open")}
          >
            <span className="absolute inset-0 p-[7%]">
              <span className="relative block h-full w-full">
                <Image
                  src={current.src}
                  alt={current.alt}
                  fill
                  priority
                  // Larger than the frame so the hover magnifier stays sharp.
                  sizes="(min-width: 1024px) 1200px, 100vw"
                  draggable={false}
                  className="object-contain transition-transform duration-200 ease-out"
                  style={lens ? { transform: "scale(2.2)", transformOrigin: `${lens.x}% ${lens.y}%` } : undefined}
                />
              </span>
            </span>
            <span className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-paper/90 px-3 py-1.5 text-[12px] font-medium text-ink shadow-sm backdrop-blur">
              <SearchIcon className="h-3.5 w-3.5" /> {t("hint")}
            </span>
          </button>
        ) : (
          empty
        )}
        {overlay}
      </div>

      {images.length > 1 && (
        <div className="mt-4 grid grid-cols-5 gap-3">
          {images.map((img, i) => (
            <button
              key={img.src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`${t("photo")} ${i + 1}`}
              className={`relative aspect-square overflow-hidden rounded-xl border bg-white p-[8%] transition ${
                i === active ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-accent/50"
              }`}
            >
              <span className="relative block h-full w-full">
                <Image src={img.src} alt={img.alt} fill sizes="120px" draggable={false} className="object-contain" />
              </span>
            </button>
          ))}
        </div>
      )}

      {open && current && (
        <Lightbox images={images} index={active} onIndex={setActive} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}

function Lightbox({ images, index, onIndex, onClose }: { images: GalleryImage[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const t = useTranslations("gallery");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const lastTap = useRef(0);
  const img = images[index];

  const reset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);
  const go = useCallback(
    (d: number) => {
      onIndex((index + d + images.length) % images.length);
      reset();
    },
    [index, images.length, onIndex, reset],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [go, onClose]);

  const setZoomTo = (z: number) => {
    const next = Math.min(4, Math.max(1, z));
    setZoom(next);
    if (next === 1) setPan({ x: 0, y: 0 });
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black/95" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between gap-3 p-4 text-paper">
        <span className="text-[14px] text-paper/70">
          {index + 1} / {images.length}
        </span>
        <div className="flex items-center gap-2">
          <button onClick={() => setZoomTo(zoom - 0.75)} className="h-11 w-11 rounded-full bg-paper/10 text-[22px] leading-none hover:bg-paper/20" aria-label={t("zoomOut")}>
            −
          </button>
          <button onClick={() => setZoomTo(zoom + 0.75)} className="h-11 w-11 rounded-full bg-paper/10 text-[22px] leading-none hover:bg-paper/20" aria-label={t("zoomIn")}>
            +
          </button>
          <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-paper/10 hover:bg-paper/20" aria-label={t("close")}>
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="relative flex-1 touch-none select-none overflow-hidden"
        onWheel={(e) => setZoomTo(zoom - e.deltaY * 0.002)}
        onPointerDown={(e) => {
          const now = Date.now();
          if (now - lastTap.current < 300) setZoomTo(zoom > 1 ? 1 : 2.5);
          lastTap.current = now;
          if (zoom > 1) {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
          }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setPan({ x: drag.current.px + (e.clientX - drag.current.x) / zoom, y: drag.current.py + (e.clientY - drag.current.y) / zoom });
        }}
        onPointerUp={() => (drag.current = null)}
        onClick={(e) => {
          if (e.target === e.currentTarget && zoom === 1) onClose();
        }}
      >
        <div
          className="absolute inset-4 sm:inset-10"
          style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`, transition: drag.current ? "none" : "transform 150ms ease-out" }}
        >
          <Image src={img.src} alt={img.alt} fill sizes="100vw" draggable={false} className="object-contain" />
        </div>

        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 rotate-180 items-center justify-center rounded-full bg-paper/10 text-paper hover:bg-paper/20" aria-label={t("previous")}>
              <ChevronRightIcon className="h-6 w-6" />
            </button>
            <button onClick={() => go(1)} className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-paper/10 text-paper hover:bg-paper/20" aria-label={t("next")}>
              <ChevronRightIcon className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
      <p className="p-3 text-center text-[13px] text-paper/60">{t("zoomHint")}</p>
    </div>
  );
}
