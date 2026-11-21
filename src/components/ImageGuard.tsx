"use client";

import { useEffect } from "react";

/**
 * Cilësimet → "Mbroj fotot nga kopjimi": blocks the right-click menu ("Save image as…") and
 * dragging images out of the page. The CSS half (no long-press save on phones, no drag
 * ghost) lives in globals.css under [data-protect-images]. A screenshot can't be prevented
 * by any website — this stops the casual copying.
 */
export function ImageGuard() {
  useEffect(() => {
    const isImage = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === "IMG" || t.tagName === "PICTURE" || Boolean(t.closest("[data-product-photo]")));
    const block = (e: Event) => {
      if (isImage(e.target)) e.preventDefault();
    };
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    return () => {
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
    };
  }, []);
  return null;
}
