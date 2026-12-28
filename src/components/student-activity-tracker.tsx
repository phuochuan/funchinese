"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { redirectToLogin } from "@/lib/client-session";
import { apiPath, stripAppBasePath } from "@/lib/app-url";

const HEARTBEAT_INTERVAL_MS = 60_000;

export function UserActivityTracker() {
  const pathname = stripAppBasePath(usePathname());
  const interactedRef = useRef(true);
  const sendingRef = useRef(false);

  const sendHeartbeat = useCallback(async () => {
    if (document.visibilityState !== "visible" || sendingRef.current) return;

    const interacted = interactedRef.current;
    interactedRef.current = false;
    sendingRef.current = true;

    try {
      const response = await fetch(apiPath("/api/activity/heartbeat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pathname, interacted }),
        cache: "no-store",
      });
      if (response.status === 401) {
        redirectToLogin("session_expired");
        return;
      }
      if (!response.ok) interactedRef.current ||= interacted;
    } catch {
      interactedRef.current ||= interacted;
    } finally {
      sendingRef.current = false;
    }
  }, [pathname]);

  useEffect(() => {
    interactedRef.current = true;
    void sendHeartbeat();

    const interval = window.setInterval(() => void sendHeartbeat(), HEARTBEAT_INTERVAL_MS);
    const markInteraction = () => {
      interactedRef.current = true;
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        interactedRef.current = true;
        void sendHeartbeat();
      }
    };

    window.addEventListener("pointerdown", markInteraction, { passive: true });
    window.addEventListener("keydown", markInteraction);
    window.addEventListener("scroll", markInteraction, { passive: true, capture: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pointerdown", markInteraction);
      window.removeEventListener("keydown", markInteraction);
      window.removeEventListener("scroll", markInteraction, { capture: true });
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [sendHeartbeat]);

  return null;
}
