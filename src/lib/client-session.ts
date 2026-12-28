"use client";

import { apiPath, stripAppBasePath } from "@/lib/app-url";

let redirectingToLogin = false;

function safeReturnTo() {
  const value = `${stripAppBasePath(window.location.pathname)}${window.location.search}${window.location.hash}`;
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function redirectToLogin(reason: "session_expired" | "session_expiring") {
  if (redirectingToLogin) return;
  redirectingToLogin = true;

  const params = new URLSearchParams({
    reason,
    returnTo: safeReturnTo(),
  });
  window.location.replace(apiPath(`/api/auth/logout?${params.toString()}`));
}
