"use client";

import { appPath } from "@/lib/app-url";

import { useState } from "react";
import Link from "next/link";

type Row = {
  id: string;
  title: string;
  hskLevel: string;
  isPublished: boolean;
  publicPublication: {
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    accessTier: "FREE" | "PREMIUM";
    featured: boolean;
    sortOrder: number;
  } | null;
};

export function AdminPublicationTable({ initialRows, canEdit }: { initialRows: Row[]; canEdit: boolean }) {
  const [rows, setRows] = useState(initialRows);
  const [message, setMessage] = useState("");
  const update = async (courseId: string, values: Partial<NonNullable<Row["publicPublication"]>>) => {
    setMessage("");
    const current = rows.find((row) => row.id === courseId);
    const publication = { status: "DRAFT" as const, accessTier: "FREE" as const, featured: false, sortOrder: 0, ...current?.publicPublication, ...values };
    const response = await fetch(appPath(`/learn/api/admin/publications/courses/${courseId}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(publication),
    });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Không thể cập nhật"); return; }
    setRows((items) => items.map((row) => row.id === courseId ? { ...row, publicPublication: data.publication } : row));
    setMessage("Đã cập nhật publication.");
  };

  return (
    <div>
      {message && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{message}</p>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="p-4">Khóa học</th><th className="p-4">Nguồn V1</th><th className="p-4">Public status</th><th className="p-4">Quyền truy cập</th><th className="p-4">Nổi bật</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="p-4"><Link href={`/learn/admin/publications/${row.id}`} className="font-bold text-slate-900 hover:text-emerald-700 hover:underline">{row.title}</Link><p className="text-xs text-slate-500">{row.hskLevel.replace("HSK", "HSK ")} · quản lý bài học</p></td>
                <td className="p-4"><span className={`rounded-full px-2 py-1 text-xs font-bold ${row.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{row.isPublished ? "Published" : "Draft"}</span></td>
                <td className="p-4"><select disabled={!canEdit} value={row.publicPublication?.status ?? "DRAFT"} onChange={(event) => void update(row.id, { status: event.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED" })} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-50"><option>DRAFT</option><option disabled={!row.isPublished}>PUBLISHED</option><option>ARCHIVED</option></select></td>
                <td className="p-4"><select disabled={!canEdit} value={row.publicPublication?.accessTier ?? "FREE"} onChange={(event) => void update(row.id, { accessTier: event.target.value as "FREE" | "PREMIUM" })} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-50"><option>FREE</option><option>PREMIUM</option></select></td>
                <td className="p-4"><input disabled={!canEdit} type="checkbox" checked={row.publicPublication?.featured ?? false} onChange={(event) => void update(row.id, { featured: event.target.checked })} className="h-5 w-5 accent-emerald-700 disabled:opacity-50" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
