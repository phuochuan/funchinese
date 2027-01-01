"use client";

import "./practice.css";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiPath } from "@/lib/app-url";
import {
  emptySubmission, type Direction, type Feedback, type HistoryItem,
  type PublicSession, type Submission, type GenerationJob,
} from "@/lib/translation/contracts";

const directionLabel = (direction: Direction) => direction === "vi-zh" ? "Việt → Trung" : "Trung → Việt";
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
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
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

  const history = overview?.history.items.filter(item => filter === "all" || (item.status === "translation_done") === (filter === "done")) ?? [];
  const completed = session?.status === "translation_done";
  const waiting = !!operation || !!generatingId || !!gradingId;
  const locked = busy || waiting;
  const readyToSubmit = [submission.answers.s1, submission.answers.s2, submission.answers.s3, submission.answers.p1]
    .every((answer) => answer.trim()) && (submission.skipWriting || !!submission.answers.w1.trim());

  return (
    <div className="translation-practice">
      <div>
        {error && (
          <div role="alert" className="rounded-xl border border-error/30 bg-error/5 p-4 text-sm text-error">
            {error}
          </div>
        )}
        {loading && (
          <p role="status" className="text-sm">
            Đang tải lớp học và lịch sử luyện tập…
          </p>
        )}
        {waiting && (
          <WaitingCard
            grading={operation === "evaluation" || !!gradingId}
            paused={pollingPaused}
            retry={() => {
              setError("");
              setPollingPaused(false);
            }}
          />
        )}
        {!overview && !loading && (
          <button
            className={outlineButton}
            onClick={() => {
              setError("");
              setLoading(true);
              void loadOverview()
                .catch((reason: Error) => setError(reason.message))
                .finally(() => setLoading(false));
            }}
          >
            Thử tải lại
          </button>
        )}

        {!session && overview && (
          <>
            <header className="hero">
              <div><h1>Luyện dịch & viết</h1><p>Rèn cách diễn đạt tự nhiên qua từng câu, từng đoạn văn.</p></div>
              <span className="practice-badge">{directionLabel(direction)} {overview.profile?.level}</span>
            </header>
            <section className="study-card create-card">
              <div className="create-copy">
                <div className="create-icon" aria-hidden>
                  <span className="material-symbols-outlined">edit_note</span>
                </div>
                <div>
                  <h3>Bài luyện mới</h3>
                  <p>
                    {overview.profile
                      ? `${overview.profile.level} · ${overview.profile.className} · Nội dung từ bài đã học và các lớp thấp hơn.`
                      : "Bạn cần tham gia lớp đang học có cấp HSK và có bài đã mở để bắt đầu."}
                  </p>
                  <p className="mt-1">3 câu ngắn · 1 đoạn văn · 1 bài viết tùy chọn</p>
                </div>
              </div>
                  <div className="study-tabs" role="group" aria-label="Chọn chiều dịch">
                    {(["vi-zh", "zh-vi"] as const).map((value) => (
                      <button
                        key={value}
                        disabled={locked}
                        aria-pressed={direction === value}
                        onClick={() => setDirection(value)}
                      >
                        {directionLabel(value)}
                      </button>
                    ))}
                  </div>
              <button className="primary" disabled={locked || !overview.profile} onClick={start}>
                Tạo bài luyện →
              </button>
            </section>
            <section className="study-card mt-4">
            <div className="section-title">
              <div><h2>Lịch sử luyện tập</h2><span className="subtle">{history.length} bài đã tải</span></div>
              <div className="study-tabs" role="group" aria-label="Lọc lịch sử">
                {([["all","Tất cả"],["active","Đang làm"],["done","Đã chấm"]] as const).map(([key,label]) =>
                  <button key={key} aria-pressed={filter === key} onClick={()=>setFilter(key)}>{label}</button>)}
              </div>
            </div>
            {!history.length && <p className="py-5">Chưa có bài luyện trong danh sách này.</p>}
            <div className="history">
              {history.map((item) => (
                <button
                  className="history-card"
                  key={item.id}
                  disabled={locked}
                  onClick={() => openSession(item.id)}
                >
                  <span className="history-icon" aria-hidden>
                    {item.status === "translation_done" ? "文" : "✎"}
                  </span>
                  <span className="history-info">
                    <b>
                      {directionLabel(item.direction)} · {item.level}
                    </b>
                    <small>
                      {new Date(item.createdAt).toLocaleString("vi-VN", {
                        timeZone: "Asia/Ho_Chi_Minh",
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </small>
                  </span>
                  <span className="practice-badge">{item.status === "translation_done" ? "Đã chấm" : item.status === "translation_grading" ? "Đang chấm" : "Đang làm"}</span>
                  <span className="link">
                    {item.status === "translation_done"
                      ? `${item.score}/100 · Xem bài`
                      : item.status === "translation_grading"
                        ? "Đang chấm"
                        : "Tiếp tục →"}
                  </span>
                </button>
              ))}
            </div>
            {overview.history.hasMore && (
              <button
                className="secondary mt-4"
                disabled={locked}
                onClick={() => {
                  setBusy(true);
                  void loadOverview(overview.history.page + 1)
                    .catch((reason: Error) => setError(reason.message))
                    .finally(() => setBusy(false));
                }}
              >
                Xem thêm bài luyện
              </button>
            )}
            </section>
          </>
        )}

        {session && !waiting && (
          <>
            <div className="exercise-head">
              <button
                className="back"
                disabled={locked || unsaved}
                onClick={() => {
                  setSession(null);
                  setError("");
                  document.querySelector("main")?.scrollTo(0, 0);
                  void loadOverview().catch((reason: Error) => setError(reason.message));
                }}
              >
                ← Danh sách bài luyện
              </button>
              <div className="exercise-meta">
                <b>{session.level}</b> · {directionLabel(session.direction)} · {session.date}
              </div>
            </div>
            {session.result && (
              <section className={`${panel} border-primary/30`} aria-label="Kết quả luyện tập">
                <h2 className="font-bold">Kết quả của bạn</h2>
                <p className="mt-3 text-3xl font-extrabold text-primary">
                  {session.result.translationScore}
                  <span className="text-base">/100 điểm dịch</span>
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {[
                    ["Part 1 · Dịch câu", session.result.partScores.sentences],
                    ["Part 2 · Dịch đoạn", session.result.partScores.paragraph],
                    ["Part 3 · Viết theo đề", session.result.partScores.writing],
                  ].map(([label, score]) => (
                    <div key={label} className="rounded-xl bg-surface-container p-3">
                      <p className="text-xs text-on-surface-variant">{label}</p>
                      <p className="mt-1 font-bold">{score === null ? "Đã bỏ qua" : `${score}/100`}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-on-surface-variant">
                  Điểm viết tính riêng. AI chấp nhận nhiều cách diễn đạt đúng; bài tham khảo là một cách trả lời.
                </p>
              </section>
            )}

            {completed ? (
              session.questions.map((question, index) => {
                const feedback = session.result?.items.find((item) => item.questionId === question.id);
                return (
                  <article className="task-card mt-4" key={question.id}>
                    <div className="question">
                      <small>{stepLabel(index)}</small>
                      {question.source}
                    </div>
                    {question.part === 3 && (
                      <a className="link" href={session.event.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Xem nguồn sự kiện ↗
                      </a>
                    )}
                    <p className="subtle mt-3">Bài làm của bạn</p>
                    <p className="whitespace-pre-wrap break-words">
                      {question.part === 3 && submission.skipWriting
                        ? "Đã bỏ qua"
                        : submission.answers[question.id]}
                    </p>
                    {feedback && <FeedbackView item={feedback} />}
                  </article>
                );
              })
            ) : (
              <Practice
                session={session}
                submission={submission}
                saveState={saveState}
                ready={readyToSubmit}
                submit={submit}
                save={() => persistDraft(submission)}
                onBlur={() => {
                  if (unsaved && !busy) persistDraft(submission);
                }}
                change={(next, save) => {
                  revision.current += 1;
                  setUnsaved(true);
                  setSaveState("Có thay đổi chưa lưu");
                  setSubmission(next);
                  if (save) persistDraft(next);
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function stepLabel(index: number) {
  return index < 3 ? `Câu ${index + 1}` : index === 3 ? "Đoạn văn cần dịch" : "Đề viết hôm nay";
}

function Practice({
  session,
  submission,
  saveState,
  ready,
  change,
  onBlur,
  save,
  submit,
}: {
  session: PublicSession;
  submission: Submission;
  saveState: string;
  ready: boolean;
  change: (value: Submission, save?: boolean) => void;
  onBlur: () => void;
  save: () => void;
  submit: () => void;
}) {
  const { answers, skipWriting } = submission;
  const [step, setStep] = useState(() => {
    const missing = session.questions.findIndex((q) => !answers[q.id].trim());
    return missing < 0 ? 4 : missing;
  });
  const { id, part, source } = session.questions[step];
  const language = part === 3 || session.direction === "vi-zh" ? "tiếng Trung" : "tiếng Việt";
  const titles = ["Dịch câu", "Dịch đoạn văn", "Viết theo đề"];
  const [confirmed, setConfirmed] = useState(step);
  const progress = session.questions.slice(0, confirmed).filter((q) => answers[q.id].trim()).length;
  const skipped = part === 3 && skipWriting;
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    document.querySelector("main")?.scrollTo(0, 0);
  }, [step]);
  return (
    <>
      <header className="hero">
        <div>
          <div className="eyebrow">Buổi luyện hôm nay</div>
          <h1>Chậm mà chắc 🌱</h1>
          <p>Viết câu trả lời bằng {language}. Bạn có thể lưu nháp bất cứ lúc nào.</p>
        </div>
      </header>
      <div className="work-layout">
        <div className="work-main">
          <div className="progress-card">
            <div className="progress-top">
              <b>Tiến độ bài luyện</b>
              <span aria-live="polite">{progress} / 4 câu & đoạn đã hoàn thành</span>
            </div>
            <div className="progress-track">
              <i style={{ width: `${progress * 25}%` }} />
            </div>
          </div>
          <section className="task-card">
            <div className="task-title">
              <div className="number">0{part}</div>
              <h3>
                Part {part} · {titles[part - 1]}
              </h3>
              <span>{part === 1 ? `Câu ${step + 1} / 3` : part === 3 ? "Tùy chọn" : "1 đoạn"}</span>
            </div>
            <label className="question" htmlFor="translation-answer">
              <small>{stepLabel(step)}</small>
              {source}
            </label>
            {part === 3 && (
              <div className="mb-4 space-y-3">
                <a className="link" href={session.event.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Xem nguồn sự kiện ↗
                </a>
                <label className="flex gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={skipWriting}
                    onChange={(e) => change({ ...submission, skipWriting: e.target.checked }, true)}
                  />
                  Bỏ qua Part 3 (không ảnh hưởng điểm dịch)
                </label>
              </div>
            )}
            {!skipped && (
              <textarea
                key={id}
                ref={field}
                className="answer"
                id="translation-answer"
                placeholder={`Nhập câu trả lời bằng ${language}…`}
                value={answers[id]}
                maxLength={part === 1 ? 1000 : 4000}
                rows={part === 1 ? 3 : 6}
                onChange={(e) => change({ ...submission, answers: { ...answers, [id]: e.target.value } })}
                onBlur={onBlur}
              />
            )}
            <div className="step-actions">
              {step === 0 ? (
                <span className="step-hint">Hãy hoàn thành câu này để mở câu tiếp theo.</span>
              ) : (
                <button className="secondary" onClick={() => setStep(step - 1)}>
                  ← {step === 4 ? "Xem lại Part 2" : "Câu trước"}
                </button>
              )}
              {step < 4 && (
                <button
                  className="primary"
                  disabled={!answers[id].trim()}
                  onClick={() => {
                    setConfirmed(Math.max(confirmed, step + 1));
                    setStep(step + 1);
                  }}
                >
                  {step === 3 ? "Hoàn thành đoạn văn" : `Hoàn thành câu ${step + 1}`} →
                </button>
              )}
            </div>
            {part === 1 && (
              <div className="step-dots" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={i === step ? "current" : i < step ? "done" : ""}>
                    {i + 1}
                  </span>
                ))}
              </div>
            )}
          </section>
          {part === 1 && (
            <div className="task-card subtle">🔒 Part 2 · Dịch đoạn văn sẽ mở khi bạn hoàn thành 3 câu.</div>
          )}
          <div className="bottom-actions">
            <button className="secondary" onClick={save}>
              Lưu nháp
            </button>
            <button className="primary" disabled={!ready || step < 4} onClick={submit}>
              Nộp bài & xem nhận xét →
            </button>
          </div>
          <p role="status" className="subtle mt-2 text-right">
            {saveState}
          </p>
        </div>
        <aside className="work-aside">
          <div className="side-card">
            <h3>Cấu trúc bài luyện</h3>
            <div className="part-list">
              {titles.map((title, i) => (
                <div className="part" key={title}>
                  <div className="part-dot">{i + 1}</div>
                  <div>
                    <b>{title}</b>
                    {
                      ["3 câu ngắn · làm lần lượt", "Mở sau khi hoàn thành Part 1", "Tùy chọn · tính điểm riêng"][
                        i
                      ]
                    }
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="side-card">
            <h3>💡 Mẹo nhỏ</h3>
            <p>
              Đừng quá lo nếu chưa nhớ hết từ vựng. Hãy thử viết câu đơn giản trước, sau đó kiểm tra lại ngữ pháp
              và cách dùng từ.
            </p>
          </div>
          <div className="ai-card">
            <div className="ai-title">✨ FunChinese AI</div>
            <p>Cần gợi ý từ vựng hoặc giải thích cấu trúc câu?</p>
            <button onClick={() => window.dispatchEvent(new Event("funchinese:open-chat"))}>
              Hỏi trợ lý AI →
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
