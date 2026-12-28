"use client";

import { appPath } from "@/lib/app-url";

import { useState } from "react";

type LessonRow = {
  id: string;
  title: string;
  isPublished: boolean;
  publicPublication: { status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; accessTier: "FREE" | "PREMIUM"; sortOrder: number } | null;
};

export function AdminLessonPublicationList({ courseId, initialRows, canEdit }: { courseId: string; initialRows: LessonRow[]; canEdit: boolean }) {
  const [rows, setRows] = useState(initialRows);
  const [message, setMessage] = useState("");
  const update = async (lessonId: string, patch: Partial<NonNullable<LessonRow["publicPublication"]>>) => {
    const current = rows.find((row) => row.id === lessonId);
    const publication = { status: "DRAFT" as const, accessTier: "FREE" as const, sortOrder: 0, ...current?.publicPublication, ...patch };
    const response = await fetch(appPath(`/learn/api/admin/publications/lessons/${lessonId}`), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...publication, courseId }) });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Không thể cập nhật"); return; }
    setRows((items) => items.map((row) => row.id === lessonId ? { ...row, publicPublication: data.publication } : row));
    setMessage("Đã cập nhật bài học.");
  };
  return <div>{message && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{message}</p>}<div className="space-y-3">{rows.map((row, index) => <div key={row.id} className="grid items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_auto_auto]"><div><p className="text-xs font-bold text-slate-400">Bài {index + 1}</p><p className="font-extrabold text-slate-900">{row.title}</p><p className="text-xs text-slate-500">Nguồn V1: {row.isPublished ? "published" : "draft"}</p></div><select disabled={!canEdit} value={row.publicPublication?.status ?? "DRAFT"} onChange={(event) => void update(row.id, { status: event.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED" })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-50"><option>DRAFT</option><option disabled={!row.isPublished}>PUBLISHED</option><option>ARCHIVED</option></select><select disabled={!canEdit} value={row.publicPublication?.accessTier ?? "FREE"} onChange={(event) => void update(row.id, { accessTier: event.target.value as "FREE" | "PREMIUM" })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-50"><option>FREE</option><option>PREMIUM</option></select></div>)}</div></div>;
}
