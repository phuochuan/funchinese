"use client";

import { appPath } from "@/lib/app-url";

import { useState } from "react";

export function LearnerLogoutButton() {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await fetch(appPath("/learn/api/auth/logout"), { method: "POST" });
        window.location.assign(appPath("/learn"));
      }}
      className="rounded-full border border-emerald-900/15 px-4 py-2 text-sm font-bold text-emerald-950 transition hover:bg-emerald-50 disabled:opacity-60"
    >
      {pending ? "Đang thoát…" : "Đăng xuất"}
    </button>
  );
}
