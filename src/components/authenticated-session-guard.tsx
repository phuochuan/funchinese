"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { redirectToLogin } from "@/lib/client-session";
import { apiPath } from "@/lib/app-url";

const WARNING_THRESHOLD_MS = 5 * 60 * 60 * 1000;
const URGENT_THRESHOLD_MS = 30 * 60 * 1000;
const CHECK_TIMEOUT_MS = 8_000;

type SessionStatus = {
  status: "valid";
  expiresAt: string;
  serverTime: string;
  remainingSeconds: number;
};

function formatRemaining(remainingMs: number) {
  const totalMinutes = Math.max(0, Math.ceil(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} giờ`;
  return `${hours} giờ ${minutes} phút`;
}

export function AuthenticatedSessionGuard({ children }: { children: React.ReactNode }) {
  const [initialCheckPending, setInitialCheckPending] = useState(true);
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedExpiry, setDismissedExpiry] = useState<string | null>(null);
  const [dismissedUrgentExpiry, setDismissedUrgentExpiry] = useState<string | null>(null);
  const checkingRef = useRef(false);

  const checkSession = useCallback(async (initial = false) => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    try {
      const response = await fetch(apiPath("/api/auth/session-status"), {
        cache: "no-store",
        signal: controller.signal,
      });

      if (response.status === 401) {
        redirectToLogin("session_expired");
        return;
      }

      if (!response.ok) return;
      const payload = await response.json() as SessionStatus;
      const expiry = new Date(payload.expiresAt).getTime();
      const serverTime = new Date(payload.serverTime).getTime();
      if (Number.isNaN(expiry) || Number.isNaN(serverTime)) return;

      setExpiresAtMs(expiry);
      setClockOffsetMs(serverTime - Date.now());
      setNowMs(Date.now());
    } catch {
      // Route handlers remain the security boundary. A transient status-check
      // failure must not turn into another full-page "load fail".
    } finally {
      window.clearTimeout(timeout);
      checkingRef.current = false;
      if (initial) setInitialCheckPending(false);
    }
  }, []);

  useEffect(() => {
    void checkSession(true);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void checkSession();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [checkSession]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const remainingMs = expiresAtMs === null
    ? null
    : expiresAtMs - (nowMs + clockOffsetMs);

  useEffect(() => {
    if (remainingMs !== null && remainingMs <= 0) redirectToLogin("session_expired");
  }, [remainingMs]);

  const expiryKey = expiresAtMs === null ? null : String(expiresAtMs);
  const urgent = remainingMs !== null && remainingMs <= URGENT_THRESHOLD_MS;
  const showWarning = remainingMs !== null
    && remainingMs > 0
    && remainingMs <= WARNING_THRESHOLD_MS
    && (urgent ? dismissedUrgentExpiry !== expiryKey : dismissedExpiry !== expiryKey);

  if (initialCheckPending) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-container-low">
        <div className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest px-5 py-4 text-sm font-semibold text-on-surface shadow-sm">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
          Đang kiểm tra phiên đăng nhập...
        </div>
      </div>
    );
  }

  return (
    <>
      {children}
      {showWarning && (
        <div className={`fixed z-[200] ${urgent ? "inset-0 flex items-center justify-center bg-black/35 p-4" : "bottom-4 right-4 w-[calc(100%-2rem)] max-w-md"}`}>
          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 text-on-surface shadow-2xl">
            <div className="flex items-start gap-3">
              <span className={`material-symbols-outlined mt-0.5 ${urgent ? "text-error" : "text-primary"}`}>
                {urgent ? "warning" : "schedule"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {urgent ? "Phiên đăng nhập sắp hết hạn" : "Nhắc bạn đăng nhập lại"}
                </p>
                <p className="mt-1 text-sm leading-5 text-on-surface-variant">
                  Phiên của bạn còn khoảng {formatRemaining(remainingMs)}. Đăng nhập lại để tránh gián đoạn bài đang làm.
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (urgent) setDismissedUrgentExpiry(expiryKey);
                  else setDismissedExpiry(expiryKey);
                }}
                className="rounded-xl bg-surface-container px-4 py-2 text-sm font-semibold text-on-surface"
              >
                Tiếp tục tạm thời
              </button>
              <button
                type="button"
                onClick={() => redirectToLogin("session_expiring")}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:brightness-110"
              >
                Đăng nhập lại
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
