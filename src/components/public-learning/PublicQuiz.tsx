"use client";

import { appPath } from "@/lib/app-url";

import { useState } from "react";

type Question = { id: string; prompt: string; pinyin: string; options: string[] };
type Result = { questionId: string; answer: string; correctAnswer: string; correct: boolean };

export function PublicQuiz() {
  const [level, setLevel] = useState("HSK1");
  const [sessionId, setSessionId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Result[] | null>(null);
  const [summary, setSummary] = useState<{ correctCount: number; totalQuestions: number; xpEarned: number } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    setPending(true); setError(""); setResults(null); setSummary(null); setAnswers({});
    const response = await fetch(appPath("/learn/api/quiz/start"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level }) });
    const data = await response.json();
    if (response.ok) { setSessionId(data.sessionId); setQuestions(data.questions); } else setError(data.error || "Không tạo được quiz");
    setPending(false);
  };
  const submit = async () => {
    setPending(true); setError("");
    const response = await fetch(appPath(`/learn/api/quiz/${sessionId}/submit`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers }) });
    const data = await response.json();
    if (response.ok) { setResults(data.results); setSummary(data); } else setError(data.error || "Không nộp được quiz");
    setPending(false);
  };

  if (!questions.length) return <section className="rounded-[2rem] border border-emerald-950/10 bg-white p-8 text-center"><p className="text-5xl">🧠</p><h2 className="mt-4 text-2xl font-extrabold text-emerald-950">Kiểm tra nhanh từ vựng</h2><p className="mt-2 text-sm text-slate-500">10 câu chọn nghĩa từ nội dung miễn phí đã được duyệt.</p><select value={level} onChange={(event) => setLevel(event.target.value)} className="mt-6 rounded-xl border border-slate-200 px-4 py-3 font-bold">{[1, 2, 3, 4, 5, 6].map((item) => <option key={item} value={`HSK${item}`}>HSK {item}</option>)}</select><br /><button disabled={pending} onClick={() => void start()} className="mt-4 rounded-full bg-emerald-800 px-6 py-3 font-extrabold text-white disabled:opacity-50">{pending ? "Đang tạo…" : "Bắt đầu quiz"}</button>{error && <p className="mt-4 text-sm font-bold text-red-700">{error}</p>}</section>;

  if (results && summary) return <section className="rounded-[2rem] border border-emerald-950/10 bg-white p-7 sm:p-9"><div className="text-center"><p className="text-5xl">{summary.correctCount === summary.totalQuestions ? "🏆" : "✨"}</p><h2 className="mt-3 text-3xl font-black text-emerald-950">{summary.correctCount}/{summary.totalQuestions} câu đúng</h2><p className="mt-2 font-bold text-emerald-700">+{summary.xpEarned} XP</p></div><div className="mt-8 space-y-3">{questions.map((question) => { const result = results.find((item) => item.questionId === question.id); return <div key={question.id} className={`rounded-2xl p-4 ${result?.correct ? "bg-emerald-50" : "bg-red-50"}`}><p className="chinese-text text-xl font-black">{question.prompt} <span className="text-sm font-medium text-slate-500">{question.pinyin}</span></p><p className="mt-2 text-sm">Bạn chọn: <strong>{result?.answer || "Chưa trả lời"}</strong></p>{!result?.correct && <p className="text-sm text-red-700">Đáp án: <strong>{result?.correctAnswer}</strong></p>}</div>; })}</div><button onClick={() => { setQuestions([]); setResults(null); setSummary(null); }} className="mt-7 w-full rounded-full bg-emerald-800 px-6 py-3 font-extrabold text-white">Làm phiên khác</button></section>;

  return <section><div className="space-y-5">{questions.map((question, index) => <article key={question.id} className="rounded-3xl border border-emerald-950/10 bg-white p-6"><p className="text-xs font-black uppercase tracking-wider text-emerald-700">Câu {index + 1}</p><h2 className="chinese-text mt-3 text-3xl font-black text-emerald-950">{question.prompt}</h2><p className="font-bold text-slate-500">{question.pinyin}</p><div className="mt-5 grid gap-2 sm:grid-cols-2">{question.options.map((option) => <button type="button" key={option} onClick={() => setAnswers((current) => ({ ...current, [question.id]: option }))} className={`rounded-xl border p-3 text-left text-sm font-bold transition ${answers[question.id] === option ? "border-emerald-700 bg-emerald-50 text-emerald-900" : "border-slate-200 hover:border-emerald-300"}`}>{option}</button>)}</div></article>)}</div>{error && <p className="mt-4 rounded-xl bg-red-50 p-4 font-bold text-red-700">{error}</p>}<button disabled={pending || Object.keys(answers).length !== questions.length} onClick={() => void submit()} className="mt-6 w-full rounded-full bg-emerald-800 px-6 py-3 font-extrabold text-white disabled:opacity-50">{pending ? "Đang chấm…" : "Nộp bài"}</button></section>;
}
