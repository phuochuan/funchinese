"use client";

import { appPath } from "@/lib/app-url";

import Link from "next/link";
import { useState } from "react";

type Props = {
  mode: "login" | "register";
  returnTo: string;
  enabled: boolean;
};

export function LearnerAuthForm({ mode, returnTo, enabled }: Props) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        if (!enabled) {
          setError("Khu học tập chưa được mở trên môi trường này.");
          return;
        }
        setPending(true);
        const form = new FormData(event.currentTarget);
        const payload = mode === "register"
          ? {
              name: String(form.get("name") ?? ""),
              email: String(form.get("email") ?? ""),
              password: String(form.get("password") ?? ""),
              hskLevel: form.get("hskLevel") || null,
            }
          : {
              email: String(form.get("email") ?? ""),
              password: String(form.get("password") ?? ""),
            };
        try {
          const response = await fetch(appPath(`/learn/api/auth/${mode}`), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Không thể tiếp tục");
          window.location.assign(appPath(returnTo));
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Không thể tiếp tục");
        } finally {
          setPending(false);
        }
      }}
    >
      {mode === "register" && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Tên của bạn</span>
          <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-600" />
        </label>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Email</span>
        <input name="email" type="email" required autoComplete="email" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-600" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Mật khẩu</span>
        <input name="password" type="password" required minLength={mode === "register" ? 8 : 1} maxLength={72} autoComplete={mode === "register" ? "new-password" : "current-password"} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-600" />
      </label>
      {mode === "register" && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Trình độ hiện tại</span>
          <select name="hskLevel" defaultValue="" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-600">
            <option value="">Mới bắt đầu</option>
            {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={`HSK${level}`}>HSK {level}</option>)}
          </select>
        </label>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      <button disabled={pending || !enabled} className="w-full rounded-xl bg-emerald-700 px-5 py-3 font-extrabold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? "Đang xử lý…" : mode === "register" ? "Tạo tài khoản miễn phí" : "Đăng nhập"}
      </button>
      <p className="text-center text-sm text-slate-600">
        {mode === "register" ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
        <Link className="font-bold text-emerald-700 hover:underline" href={mode === "register" ? "/learn/login" : "/learn/register"}>
          {mode === "register" ? "Đăng nhập" : "Đăng ký"}
        </Link>
      </p>
    </form>
  );
}
