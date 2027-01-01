"use client";

import { apiPath } from "@/lib/app-url";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboard } from "@/hooks/useDashboard";

interface AssignmentCard {
  submissionId: string; assignmentId: string; title: string;
  className: string; deadline: string | null; diffHrs: number | null;
  status: string; passed: boolean | null; score: number | null;
  reassign: boolean; attempt: number; maxAttempts: number; xpReward: number;
}

const ICON_MAP: Record<string, string> = {
  DRAFT: "edit", SUBMITTED: "hourglass_top",
  GRADED: "task_alt", REASSIGNED: "refresh",
};


function DeadlineTag({ diffHrs }: { diffHrs: number | null }) {
  if (diffHrs === null) return null;
  if (diffHrs < 0)    return <span className="text-[10px] font-extrabold px-2 py-0.5 bg-error text-white rounded-full">Không đạt</span>;
  if (diffHrs < 6)    return <span className="text-[10px] font-extrabold px-2 py-0.5 bg-error text-white rounded-full">Còn {diffHrs} giờ</span>;
  if (diffHrs < 72)   return <span className="text-[10px] font-extrabold px-2 py-0.5 bg-amber-500 dark:bg-amber-600 text-white dark:text-amber-100 rounded-full">{Math.ceil(diffHrs/24)} ngày còn lại</span>;
  return null;
}

function AssignmentCard({ item }: { item: AssignmentCard }) {
  const isLate    = item.diffHrs !== null && item.diffHrs < 0 && item.status === "DRAFT";
  const showScore = item.status === "GRADED" && item.score !== null;

  return (
    <div className={`bg-surface-container-lowest rounded-2xl border p-5 flex flex-col gap-4 hover:shadow-md transition-all
      ${isLate ? "border-error/30" : "border-outline-variant/20"}`}>
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
          ${item.status === "GRADED" ? "bg-secondary/10" :
            item.status === "SUBMITTED" ? "bg-primary/10" :
            item.status === "REASSIGNED" ? "bg-error/10" : "bg-surface-container"}`}>
          <span className={`material-symbols-outlined ${
            item.status === "GRADED" ? "text-secondary" :
            item.status === "SUBMITTED" ? "text-primary" :
            item.status === "REASSIGNED" ? "text-error" : "text-on-surface-variant"}`}
            style={{ fontSize: 20 }}>{ICON_MAP[item.status] ?? "assignment"}</span>
        </div>

        <div className="flex-1 min-w-0">
          {item.diffHrs !== null && (
            <DeadlineTag diffHrs={item.diffHrs} />
          )}
          {showScore && (
            <span className="text-[10px] font-extrabold px-2 py-0.5 bg-secondary/10 text-secondary rounded-full">
              Đạt: {item.score}/10
            </span>
          )}
          {item.status === "REASSIGNED" && (
            <span className="text-[10px] font-extrabold px-2 py-0.5 bg-error/10 text-error rounded-full">Không đạt</span>
          )}
        </div>
      </div>

      {/* Content */}
      <div>
        <p className="text-xs text-on-surface-variant mb-1">
          {item.className} • Bài {item.attempt}
        </p>
        <h3 className="font-extrabold text-on-surface leading-snug mb-1">{item.title}</h3>
        <p className="chinese-text text-sm text-primary/70">學習進度管理</p>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2 border-t border-outline-variant/20">
        <div>
          {item.deadline && (
            <p className="text-xs text-on-surface-variant">
              Deadline:&nbsp;
              <span className={item.diffHrs !== null && item.diffHrs < 6 ? "text-error font-bold" : ""}>
                {item.diffHrs !== null && item.diffHrs < 24
                  ? `${new Date(item.deadline).getHours()}:${String(new Date(item.deadline).getMinutes()).padStart(2,"0")} Hôm nay`
                  : new Date(item.deadline).toLocaleDateString("vi-VN", { day: "2-digit", month: "short" })
                }
              </span>
            </p>
          )}
        </div>

        {item.status === "DRAFT" && (
          <Link href={`/home/student/assignments/${item.assignmentId}`}
            className="flex items-center gap-1.5 bg-primary text-on-primary text-xs font-bold px-4 py-2 rounded-xl hover:brightness-110 transition-all">
            Làm bài
          </Link>
        )}
        {item.status === "SUBMITTED" && (
          <span className="text-xs text-on-surface-variant italic">Chờ chấm</span>
        )}
        {item.status === "GRADED" && (
          <Link href={`/home/student/assignments/${item.assignmentId}`}
            className="text-xs font-bold text-primary hover:underline">
            Xem kết quả
          </Link>
        )}
        {item.status === "REASSIGNED" && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-error">Cần làm lại bài tập này</span>
            <Link href={`/home/student/assignments/${item.assignmentId}`}
              className="text-xs font-bold text-on-surface border border-outline-variant/40 px-3 py-1.5 rounded-lg hover:bg-surface-container transition-all">
              Xem lỗi sai
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StudentAssignmentsPage() {
  const [items,   setItems]   = useState<AssignmentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState("pending");
  const { data } = useDashboard();

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiPath(`/api/student/assignments?filter=${filter}`), {signal: controller.signal})
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(result => { if (!controller.signal.aborted) setItems(result.assignments ?? []); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filter]);

  return (
    <div className="study-wrap">
      {/* Hero */}
      <div className="flex items-start gap-4 mb-8">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-extrabold text-on-surface">Bài tập</h1>
          </div>
          <p className="text-sm text-on-surface-variant">
            Hoàn thành bài tập để nâng cao kỹ năng và ghi điểm thưởng mỗi ngày.
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-tertiary/10 text-tertiary px-3 py-1.5 rounded-xl text-sm font-bold flex-shrink-0 border border-tertiary/20">
          <span className="material-symbols-outlined" style={{ fontSize: 16, fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
          Chuỗi {data?.user.streakDays ?? "—"} ngày
        </div>
      </div>

      <section className="study-card">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <h2 className="text-lg font-bold">Danh sách bài tập</h2><div className="study-tabs">
          {[
            { key: "pending",   label: "Chưa nộp"  },
            { key: "submitted", label: "Đã nộp"    },
            { key: "graded",    label: "Đã chấm"   },
          ].map(f => (
            <button key={f.key} onClick={() => {
              if (filter !== f.key) { setLoading(true); setFailed(false); setItems([]); setFilter(f.key); }
            }}
              aria-pressed={filter === f.key}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {loading ? [1,2,3].map(i => (
          <div key={i} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 p-5 h-52 animate-pulse" />
        )) : items.map(item => (
          <AssignmentCard key={item.submissionId} item={item} />
        ))}

      </div>
      {failed && <p role="alert">Chưa tải được bài tập. <button className="font-bold text-primary" onClick={() => window.location.reload()}>Thử lại</button></p>}
      {!loading && !failed && !items.length && (
        <div className="py-14 text-center">
          <span className="study-icon material-symbols-outlined">assignment</span>
          <h3 className="mt-4 font-bold">{filter === "pending" ? "Bạn không còn bài tập nào cần nộp." : filter === "submitted" ? "Chưa có bài đã nộp." : "Chưa có bài được chấm."}</h3>
          <p className="mt-1">Trong lúc chờ bài mới, hãy ôn lại từ vựng đã học.</p>
          <Link className="mt-5 inline-block rounded-xl bg-primary px-5 py-3 font-bold text-on-primary" href="/home/student/flashcard">Ôn từ vựng →</Link>
        </div>
      )}
      </section>
    </div>
  );
}
