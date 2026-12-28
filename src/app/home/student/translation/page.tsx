"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiPath } from "@/lib/app-url";
import {
  emptySubmission, type Direction, type Feedback, type HistoryItem,
  type PublicSession, type Submission, type GenerationJob,
} from "@/lib/translation/contracts";

const directionLabel = (direction: Direction) => direction === "vi-zh" ? "Việt → Trung" : "Trung → Việt";
const button = "rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary disabled:opacity-50";
const outlineButton = "rounded-xl border border-outline-variant/40 px-4 py-2 text-sm font-semibold disabled:opacity-50";
const panel = "rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 md:p-6";
const criterionLabels: Record<keyof Feedback["criteria"], string> = {
  meaning: "Ý nghĩa / đúng chủ đề", vocabulary: "Từ vựng", grammar: "Ngữ pháp",
  wordOrder: "Trật tự từ", naturalness: "Độ tự nhiên", completion: "Hoàn thành yêu cầu",
};

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(apiPath(`/api/student/translation${path}`), {
    method, headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error(payload?.error || "Chưa thể kết nối. Bạn thử lại nhé.");
  return payload as T;
}

type Overview = {
  profile: { level: string; className: string } | null;
  history: { items: HistoryItem[]; hasMore: boolean; page: number };
  pendingGeneration: GenerationJob | null;
};

function WaitingCard({ grading, paused, retry }: { grading: boolean; paused: boolean; retry: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <section className={`${panel} overflow-hidden border-primary/25 bg-primary/5`} aria-label="Tiến trình bài luyện">
    <div className="flex items-center gap-4">
      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-4 border-primary/15 border-t-primary motion-safe:animate-spin" />
        <span className="text-xl font-bold text-primary motion-safe:animate-pulse">学</span>
      </div>
      <div className="min-w-0">
        <p role="status" className="font-bold">{paused ? "Đang chờ kết nối lại" : grading ? "Đang chấm bài của bạn…" : "Đang chuẩn bị bài luyện cho bạn…"}</p>
        <p className="mt-1 text-sm leading-6 text-on-surface-variant">
          {paused ? "Bài vẫn được lưu trên hệ thống. Bạn có thể kiểm tra lại kết quả."
            : grading ? "Bạn chờ một chút để nhận điểm và góp ý cho từng câu nhé."
              : "Bài luyện sẽ được ghép từ vốn từ đã học và kiểm tra trước khi gửi cho bạn."}
        </p>
      </div>
    </div>
    <div className="mt-4 flex items-center gap-2 text-xs text-on-surface-variant" aria-hidden="true">
      {[0, 1, 2].map((index) => <span key={index} style={{ animationDelay: `${index * 180}ms` }} className="h-2 w-2 rounded-full bg-primary/70 motion-safe:animate-bounce" />)}
      <span className="ml-2">Đã chờ {seconds} giây</span>
    </div>
    {seconds >= 15 && !paused && <p className="mt-3 text-xs leading-5 text-on-surface-variant">Lượt này cần thêm chút thời gian. Kết quả sẽ tự cập nhật; bạn có thể tải lại trang mà không cần gửi lại yêu cầu.</p>}
    {paused && <button className={`${outlineButton} mt-4`} onClick={retry}>Kiểm tra lại kết quả</button>}
  </section>;
}

function FeedbackView({ item }: { item: Feedback & { score: number } }) {
  return (
    <div className="mt-5 space-y-4 border-t border-outline-variant/20 pt-4">
      <p className="font-bold text-primary">{item.score}/100 điểm</p>
      <p className="text-sm leading-6">{item.feedback}</p>
      <dl className="grid grid-cols-2 gap-2 text-xs md:grid-cols-3">
        {Object.entries(item.criteria).map(([key, value]) => (
          <div key={key} className="rounded-lg bg-surface-container p-2">
            <dt className="text-on-surface-variant">{criterionLabels[key as keyof Feedback["criteria"]]}</dt>
            <dd className="mt-1 font-bold">{value}/10</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-xl bg-primary/5 p-4">
        <p className="mb-2 text-xs font-bold text-primary">Bài tham khảo</p>
        <p className="whitespace-pre-wrap break-words leading-8">{item.reference}</p>
        {item.chinese !== item.reference && <p className="mt-3 break-words leading-8 chinese-text">{item.chinese}</p>}
        <p className="mt-2 text-sm leading-6 text-on-surface-variant">{item.pinyin}</p>
      </div>
      {item.errors.length > 0 ? (
        <div className="space-y-3">
          <h4 className="text-sm font-bold">Lỗi cần chú ý</h4>
          {item.errors.map((error, index) => (
            <div key={index} className="rounded-xl bg-surface-container p-3 text-sm leading-6">
              <p className="text-xs font-bold text-primary">{criterionLabels[error.category]}</p>
              <p className="mt-1 break-words"><span className="font-semibold">Bạn viết: </span>{error.original || "Thiếu nội dung"}</p>
              <p className="break-words"><span className="font-semibold">Gợi ý sửa: </span>{error.correction}</p>
              <p className="mt-1 text-on-surface-variant">{error.explanation}</p>
            </div>
          ))}
        </div>
      ) : <p className="text-sm text-secondary">Không có lỗi cần sửa ở câu trả lời này.</p>}
      <div>
        <h4 className="text-sm font-bold">Gợi ý cải thiện</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-on-surface-variant">
          {item.suggestions.map((suggestion, index) => <li key={index}>{suggestion}</li>)}
        </ul>
      </div>
    </div>
  );
}

export default function TranslationPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [direction, setDirection] = useState<Direction>("vi-zh");
  const [session, setSession] = useState<PublicSession | null>(null);
  const [submission, setSubmission] = useState<Submission>(emptySubmission);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState("");
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  const [unsaved, setUnsaved] = useState(false);
  const [job, setJob] = useState<GenerationJob | null>(null);
  const [operation, setOperation] = useState<"generation" | "evaluation" | null>(null);
  const [pollingPaused, setPollingPaused] = useState(false);

  const showSession = useCallback((next: PublicSession) => {
    setSession(next); setSubmission(next.draft); setSaveState(""); setUnsaved(false);
    setError(next.processingError || "");
    revision.current += 1;
  }, []);

  const loadOverview = useCallback(async (page = 1) => {
    const data = await api<Overview>(`?page=${page}`);
    setOverview((previous) => page === 1 || !previous ? data : {
      ...data, history: { ...data.history, items: [...previous.history.items, ...data.history.items] },
    });
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    loadOverview().then(async (data) => {
      if (!active) return;
      if (data.pendingGeneration?.status === "generating") setJob(data.pendingGeneration);
      else {
        const pending = data.history.items.find((item) => item.status === "translation_grading");
        if (pending) {
          const next = await api<PublicSession>(`/${pending.id}`);
          if (active) showSession(next);
        }
      }
    }).catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadOverview, showSession]);

  const generatingId = job?.status === "generating" ? job.id : null;
  const gradingId = session?.status === "translation_grading" ? session.id : null;
  useEffect(() => {
    if ((!generatingId && !gradingId) || pollingPaused) return;
    let active = true;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    const poll = async () => {
      try {
        if (generatingId) {
          const next = await api<GenerationJob>(`/jobs/${generatingId}`);
          if (!active) return;
          if (next.status === "ready" && next.session) {
            setJob(null); showSession(next.session);
            void loadOverview().catch(() => undefined);
            return;
          }
          if (next.status === "failed") {
            setJob(null); setError(next.error || "Chưa tạo được bài luyện. Bạn hãy thử lại nhé.");
            return;
          }
        } else {
          const next = await api<PublicSession>(`/${gradingId}`);
          if (!active) return;
          if (next.status !== "translation_grading") {
            showSession(next); void loadOverview().catch(() => undefined);
            return;
          }
        }
        failures = 0;
      } catch {
        if (!active) return;
        failures += 1;
      }
      if (!active) return;
      if (failures >= 4 || Date.now() - started > 210_000) {
        setPollingPaused(true);
        return;
      }
      timer = setTimeout(() => void poll(), Math.min(3000 * (failures + 1), 12_000));
    };
    timer = setTimeout(() => void poll(), 1000);
    return () => { active = false; clearTimeout(timer); };
  }, [generatingId, gradingId, pollingPaused, loadOverview, showSession]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsaved) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [unsaved]);

  async function openSession(id: string) {
    setBusy(true); setError(""); setPollingPaused(false);
    try { await saveQueue.current; showSession(await api<PublicSession>(`/${id}`)); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  async function start() {
    setBusy(true); setOperation("generation"); setError(""); setPollingPaused(false);
    try {
      const next = await api<GenerationJob>("?async=1", "POST", { direction });
      setJob(next);
    } catch (reason) {
      setError((reason as Error).message);
      // The POST may have succeeded before the connection dropped.
      void loadOverview().then((data) => {
        if (data.pendingGeneration?.status === "generating") { setJob(data.pendingGeneration); setError(""); }
      }).catch(() => undefined);
    }
    finally { setBusy(false); setOperation(null); }
  }

  function persistDraft(next: Submission) {
    if (!session || session.status !== "translation_ready") return;
    setUnsaved(true);
    const savedRevision = revision.current;
    setSaveState("Đang lưu nháp…");
    // Serialize blur saves so older answers cannot overwrite a newer draft.
    saveQueue.current = saveQueue.current.catch(() => undefined).then(async () => {
      await api(`/${session.id}`, "PATCH", next);
    });
    const queued = saveQueue.current;
    void queued.then(() => {
      if (saveQueue.current !== queued || revision.current !== savedRevision) return;
      setUnsaved(false); setSaveState("Đã lưu nháp");
    }).catch(() => {
      if (saveQueue.current === queued) setSaveState("Chưa lưu được nháp. Hãy bấm Lưu nháp để thử lại.");
    });
  }

  async function submit() {
    if (!session) return;
    setBusy(true); setOperation("evaluation"); setError(""); setPollingPaused(false);
    try {
      await saveQueue.current.catch(() => undefined);
      const next = await api<PublicSession>(`/${session.id}?async=1`, "POST", submission);
      showSession(next);
    } catch (reason) {
      setError((reason as Error).message);
      void api<PublicSession>(`/${session.id}`).then((next) => {
        if (next.status !== "translation_ready") showSession(next);
      }).catch(() => undefined);
    }
    finally { setBusy(false); setOperation(null); }
  }

  const completed = session?.status === "translation_done";
  const grading = session?.status === "translation_grading";
  const waiting = !!operation || !!generatingId || !!gradingId;
  const locked = busy || waiting;
  const readyToSubmit = [submission.answers.s1, submission.answers.s2, submission.answers.s3, submission.answers.p1]
    .every((answer) => answer.trim()) && (submission.skipWriting || !!submission.answers.w1.trim());

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-on-surface md:px-8 md:py-10">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Việt ↔ Trung</p>
        <h1 className="text-2xl font-extrabold md:text-3xl">Luyện dịch & viết theo đề</h1>
        <p className="text-sm leading-6 text-on-surface-variant">Luyện câu, dịch đoạn văn và viết một đoạn tiếng Trung về sự kiện theo ngày.</p>
      </header>

      {error && <div role="alert" className="rounded-xl border border-error/30 bg-error/5 p-4 text-sm text-error">{error}</div>}
      {loading && <p role="status" className="text-sm">Đang tải lớp học và lịch sử luyện tập…</p>}
      {waiting && <WaitingCard grading={operation === "evaluation" || !!gradingId} paused={pollingPaused}
        retry={() => { setError(""); setPollingPaused(false); }} />}
      {!overview && !loading && <button className={outlineButton} onClick={() => {
        setError(""); setLoading(true);
        void loadOverview().catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false));
      }}>Thử tải lại</button>}

      {!session && overview && (
        <section className={panel}>
          <h2 className="font-bold">Bài luyện mới</h2>
          {overview.profile ? <p className="mt-2 text-sm text-on-surface-variant">
            {overview.profile.className} · {overview.profile.level} · Nội dung từ bài đã học và các lớp thấp hơn.
          </p> : <p className="mt-2 text-sm text-on-surface-variant">Bạn cần tham gia lớp đang học có cấp HSK và có bài đã mở để bắt đầu.</p>}
          <div className="my-5 flex flex-wrap gap-3" role="group" aria-label="Chọn chiều dịch">
            {(["vi-zh", "zh-vi"] as Direction[]).map((value) => (
              <button key={value} disabled={locked} aria-pressed={direction === value}
                onClick={() => setDirection(value)} className={direction === value ? button : outlineButton}>
                {directionLabel(value)}
              </button>
            ))}
          </div>
          <p className="mb-5 text-sm leading-6 text-on-surface-variant">
            Part 1: 3 câu ngắn · Part 2: 1 đoạn văn · Part 3: 1 đoạn viết theo đề (có thể bỏ qua).
            Điểm dịch là trung bình Part 1 và Part 2. Điểm viết được tính riêng.
          </p>
          <button className={button} disabled={locked || !overview.profile} onClick={() => void start()}>
            {waiting ? "Đang chuẩn bị bài luyện…" : "Tạo bài luyện"}
          </button>
        </section>
      )}

      {session && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button className={outlineButton} disabled={locked || unsaved} onClick={() => {
              setSession(null); setError(""); void loadOverview().catch((reason: Error) => setError(reason.message));
            }}>← Danh sách bài luyện</button>
            <p className="text-sm text-on-surface-variant">{session.level} · {directionLabel(session.direction)} · {session.date}</p>
          </div>

          {session.result && (
            <section className={`${panel} border-primary/30`} aria-label="Kết quả luyện tập">
              <h2 className="font-bold">Kết quả của bạn</h2>
              <p className="mt-3 text-3xl font-extrabold text-primary">{session.result.translationScore}<span className="text-base">/100 điểm dịch</span></p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  ["Part 1 · Dịch câu", session.result.partScores.sentences],
                  ["Part 2 · Dịch đoạn", session.result.partScores.paragraph],
                  ["Part 3 · Viết theo đề", session.result.partScores.writing],
                ].map(([label, score]) => <div key={label} className="rounded-xl bg-surface-container p-3">
                  <p className="text-xs text-on-surface-variant">{label}</p>
                  <p className="mt-1 font-bold">{score === null ? "Đã bỏ qua" : `${score}/100`}</p>
                </div>)}
              </div>
              <p className="mt-3 text-xs text-on-surface-variant">Điểm viết tính riêng. AI chấp nhận nhiều cách diễn đạt đúng; bài tham khảo là một cách trả lời.</p>
            </section>
          )}

          {([1, 2, 3] as const).map((part) => (
            <section key={part} className={panel}>
              <h2 className="text-lg font-bold">Part {part} · {part === 1 ? "Dịch câu" : part === 2 ? "Dịch đoạn văn" : "Viết theo đề"}</h2>
              {part === 3 && (
                <div className="mt-3 space-y-3">
                  <p className="text-sm leading-6 text-on-surface-variant">Đề viết dựa trên sự kiện lịch sử cùng ngày/tháng với ngày luyện tập. Chỉ viết một đoạn bằng tiếng Trung.</p>
                  <a href={session.event.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-primary underline">Xem nguồn sự kiện ↗</a>
                  {!completed && <label className="flex items-center gap-3 text-sm font-semibold">
                    <input type="checkbox" checked={submission.skipWriting} disabled={busy || grading}
                      onChange={(event) => {
                        const next = { ...submission, skipWriting: event.target.checked };
                        revision.current += 1;
                        setSubmission(next); persistDraft(next);
                      }} className="h-4 w-4 accent-primary" />
                    Bỏ qua Part 3 (không ảnh hưởng điểm dịch)
                  </label>}
                </div>
              )}
              <div className="mt-5 space-y-6">
                {session.questions.filter((question) => question.part === part).map((question, index) => {
                  const feedback = session.result?.items.find((item) => item.questionId === question.id);
                  const skipped = part === 3 && submission.skipWriting;
                  return <article key={question.id} className="rounded-xl border border-outline-variant/20 p-4">
                    <label htmlFor={`answer-${question.id}`} className="block">
                      <span className="text-xs font-bold text-primary">{part === 1 ? `Câu ${index + 1}` : part === 2 ? "Đoạn văn cần dịch" : "Đề viết hôm nay"}</span>
                      <span className="mt-3 block whitespace-pre-wrap break-words text-base leading-8">{question.source}</span>
                    </label>
                    {skipped ? <p className="mt-4 text-sm text-on-surface-variant">Bạn đã chọn bỏ qua phần viết.</p> : <>
                      <p className="mb-2 mt-4 text-xs font-semibold text-on-surface-variant">{completed ? "Bài làm của bạn" : `Viết ${part === 3 || session.direction === "vi-zh" ? "tiếng Trung" : "tiếng Việt"} bên dưới`}</p>
                      <textarea id={`answer-${question.id}`} value={submission.answers[question.id]}
                        onChange={(event) => {
                          revision.current += 1; setUnsaved(true); setSaveState("Có thay đổi chưa lưu");
                          setSubmission((previous) => ({ ...previous, answers: { ...previous.answers, [question.id]: event.target.value } }));
                        }} onBlur={() => { if (unsaved && !busy) persistDraft(submission); }}
                        disabled={busy || grading} readOnly={completed}
                        maxLength={part === 1 ? 1000 : 4000} rows={part === 1 ? 2 : 5}
                        className="w-full resize-y rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-3 leading-8 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                      />
                    </>}
                    {feedback && <FeedbackView item={feedback} />}
                  </article>;
                })}
              </div>
            </section>
          ))}

          {!completed && !grading && <div className="flex flex-wrap items-center gap-3 pb-6">
            <button className={button} disabled={busy || !readyToSubmit} onClick={() => void submit()}>
              {busy ? "AI đang chấm bài…" : "Nộp bài & xem nhận xét"}
            </button>
            <button className={outlineButton} disabled={busy} onClick={() => persistDraft(submission)}>Lưu nháp</button>
            <span role="status" className="text-xs text-on-surface-variant">{saveState}</span>
          </div>}
        </>
      )}

      {!session && overview && <section className={panel}>
        <h2 className="font-bold">Lịch sử luyện tập</h2>
        {!overview.history.items.length && <p className="mt-4 text-sm text-on-surface-variant">Chưa có bài luyện. Bắt đầu với hướng dịch bạn muốn luyện nhé.</p>}
        <div className="mt-4 divide-y divide-outline-variant/20">
          {overview.history.items.map((item) => <button key={item.id} disabled={locked}
            onClick={() => void openSession(item.id)} className="flex w-full items-center justify-between gap-3 py-4 text-left disabled:opacity-50">
            <span><span className="block text-sm font-semibold">{directionLabel(item.direction)} · {item.level}</span>
              <span className="mt-1 block text-xs text-on-surface-variant">{new Date(item.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span></span>
            <span className="text-sm font-bold text-primary">{item.status === "translation_done" ? `${item.score}/100 · Xem bài` : item.status === "translation_grading" ? "Đang chấm" : "Tiếp tục →"}</span>
          </button>)}
        </div>
        {overview.history.hasMore && <button className={`${outlineButton} mt-4`} disabled={locked} onClick={() => {
          setBusy(true); void loadOverview(overview.history.page + 1).catch((reason: Error) => setError(reason.message)).finally(() => setBusy(false));
        }}>Xem thêm bài luyện</button>}
      </section>}
    </div>
  );
}
