"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BrandMark } from "@/components/BrandMark";

// 4-digit PIN over the agent app, so a lost or borrowed tablet shows nothing.
// The PIN is kept only on this tablet (salted SHA-256 in localStorage) and works offline.
// Locks on open, after 5 minutes without a touch, and when the app was in the background > 1 minute.
// 5 wrong tries (or "Kam harruar PIN-in") log the agent out: then the password is needed and a new PIN is set.

const IDLE_MS = 5 * 60_000;
const BACKGROUND_MS = 60_000;
const MAX_TRIES = 5;

type Stored = { salt: string; hash: string };
const keyOf = (agentId: number) => `fk-agent-pin-${agentId}`;

async function digest(salt: string, pin: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function readStored(agentId: number): Stored | null {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(agentId)) ?? "null");
    return v && typeof v.salt === "string" && typeof v.hash === "string" ? v : null;
  } catch {
    return null;
  }
}

export function PinLock({ agentId, children }: { agentId: number; children: React.ReactNode }) {
  const t = useTranslations("agentApp.pin");
  const [stored, setStored] = useState<Stored | null | undefined>(undefined);
  const [locked, setLocked] = useState(true);
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState<string | null>(null); // setup: the PIN typed the first time
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const lastActive = useRef(Date.now());
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    setStored(readStored(agentId));
  }, [agentId]);

  const logout = useCallback(async () => {
    localStorage.removeItem(keyOf(agentId));
    await fetch("/api/users/logout", { method: "POST", credentials: "include" }).catch(() => {});
    window.location.reload();
  }, [agentId]);

  // Auto-lock: idle and background.
  useEffect(() => {
    const touch = () => (lastActive.current = Date.now());
    const onVisibility = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > BACKGROUND_MS) setLocked(true);
    };
    const timer = window.setInterval(() => {
      if (Date.now() - lastActive.current > IDLE_MS) setLocked(true);
    }, 15_000);
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const submit = useCallback(
    async (value: string) => {
      if (stored === undefined) return;
      if (!stored) {
        // First time on this tablet: choose the PIN, then type it again.
        if (first === null) {
          setFirst(value);
          setPin("");
          setError(null);
          return;
        }
        if (value !== first) {
          setFirst(null);
          setPin("");
          setError(t("mismatch"));
          return;
        }
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
        const next = { salt, hash: await digest(salt, value) };
        localStorage.setItem(keyOf(agentId), JSON.stringify(next));
        setStored(next);
        setFirst(null);
        setPin("");
        setError(null);
        lastActive.current = Date.now();
        setLocked(false);
        return;
      }
      if ((await digest(stored.salt, value)) === stored.hash) {
        setPin("");
        setError(null);
        setTries(0);
        lastActive.current = Date.now();
        setLocked(false);
        return;
      }
      const n = tries + 1;
      setTries(n);
      setPin("");
      if (n >= MAX_TRIES) {
        setError(t("tooMany"));
        setTimeout(logout, 1500);
      } else setError(t("wrong", { left: MAX_TRIES - n }));
    },
    [stored, first, tries, agentId, logout, t],
  );

  const press = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) setTimeout(() => submit(next), 120);
  };

  if (stored === undefined) return null;
  const showLock = locked || !stored;

  return (
    <>
      {/* The app keeps running underneath (sync, GPS); it is only hidden. */}
      <div className="h-full" aria-hidden={showLock} style={showLock ? { visibility: "hidden" } : undefined}>
        {children}
      </div>
      {showLock && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-paper p-6 text-center">
          <BrandMark className="h-12 w-auto" />
          <div>
            <h1 className="font-display text-[26px] font-semibold text-ink">
              {!stored ? (first === null ? t("setTitle") : t("confirmTitle")) : t("title")}
            </h1>
            <p className="mt-1 text-[15px] text-ink-soft">{!stored ? t("setHint") : t("hint")}</p>
          </div>
          <div className="flex gap-4" aria-label={t("title")}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-5 w-5 rounded-full border-2 ${i < pin.length ? "border-ink bg-ink" : "border-line"}`} />
            ))}
          </div>
          <p className="h-6 text-[15px] font-medium text-accent-deep" role="alert">{error}</p>
          <div className="grid grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <Key key={d} onClick={() => press(d)}>{d}</Key>
            ))}
            <span />
            <Key onClick={() => press("0")}>0</Key>
            <Key onClick={() => setPin((p) => p.slice(0, -1))} label={t("delete")}>⌫</Key>
          </div>
          {stored && (
            <button onClick={logout} className="text-[14px] text-ink-faint underline">{t("forgot")}</button>
          )}
        </div>
      )}
    </>
  );
}

function Key({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-20 w-20 items-center justify-center rounded-full border border-line bg-paper font-display text-[28px] font-semibold text-ink active:bg-mist"
    >
      {children}
    </button>
  );
}
