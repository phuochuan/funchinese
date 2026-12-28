"use client";

import { appPath, appResourceUrl } from "@/lib/app-url";
/* eslint-disable @next/next/no-img-element -- vocabulary images may be short-lived signed URLs */

import { useState } from "react";
import { CheckCircle2, Pencil } from "lucide-react";
import { HanziWritingPractice, getPracticeCharacters } from "@/components/HanziWritingPractice";
import { VocabularyAudioButton } from "@/components/VocabularyAudioButton";

type VocabularyItem = {
  id: string;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaningVi: string;
  exampleSentence: string | null;
  exampleVi: string | null;
  audioUrl: string | null;
  imageUrls: string[];
  contentType: "WORD" | "PHRASE" | "SENTENCE" | "GRAMMAR";
};

export function PublicLessonStudy({ lessonId, vocabularies }: { lessonId: string; vocabularies: VocabularyItem[] }) {
  const [writingVocabulary, setWritingVocabulary] = useState<VocabularyItem | null>(null);
  const [completed, setCompleted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <>
      <section className="mt-10">
        <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Từ vựng trong bài</p><h2 className="mt-2 text-3xl font-extrabold text-emerald-950">Học bằng nhiều giác quan</h2></div><span className="text-sm font-bold text-slate-500">{vocabularies.length} mục</span></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vocabularies.map((word) => {
            const canWrite = word.contentType === "WORD" && getPracticeCharacters(word.hanzi).length > 0;
            return (
              <article key={word.id} className="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
                {word.imageUrls[0] && <img src={appResourceUrl(word.imageUrls[0])} alt={`Minh họa ${word.hanzi}`} className="mb-4 h-36 w-full rounded-2xl object-cover" />}
                <div className="flex items-start justify-between gap-3"><div><p className="chinese-text text-3xl font-black text-emerald-950">{word.hanzi}</p><p className="mt-1 font-bold text-emerald-700">{word.pinyin}</p></div>{word.audioUrl && <VocabularyAudioButton vocabularyId={word.id} initialAudioUrl={word.audioUrl} audioEndpoint="/learn/api/vocabulary" />}</div>
                <p className="mt-3 font-bold text-slate-800">{word.meaningVi}</p>
                {word.hanViet && <p className="mt-1 text-xs italic text-slate-500">Hán Việt: {word.hanViet}</p>}
                {word.exampleSentence && <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm"><p className="chinese-text">{word.exampleSentence}</p>{word.exampleVi && <p className="mt-1 text-xs text-slate-500">{word.exampleVi}</p>}</div>}
                {canWrite && <button type="button" onClick={() => setWritingVocabulary(word)} className="mt-4 flex items-center gap-2 text-sm font-extrabold text-emerald-700"><Pencil className="h-4 w-4" /> Luyện viết</button>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-10 rounded-3xl bg-emerald-950 p-7 text-white sm:flex sm:items-center sm:justify-between sm:p-9">
        <div><h2 className="text-2xl font-extrabold">Bạn đã học xong bài này?</h2><p className="mt-2 text-sm text-emerald-100/75">Đánh dấu hoàn thành để lưu tiến độ và nhận 10 XP.</p></div>
        <button
          type="button"
          disabled={pending || completed}
          onClick={async () => {
            setPending(true); setError("");
            const response = await fetch(appPath(`/learn/api/progress/lessons/${lessonId}`), { method: "POST" });
            const data = await response.json();
            if (response.ok) setCompleted(true); else setError(data.error || "Không thể lưu tiến độ");
            setPending(false);
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-extrabold text-emerald-950 disabled:opacity-60 sm:mt-0"
        >
          <CheckCircle2 className="h-5 w-5" /> {completed ? "Đã hoàn thành" : pending ? "Đang lưu…" : "Hoàn thành bài"}
        </button>
        {error && <p className="mt-3 text-sm font-bold text-red-200 sm:absolute">{error}</p>}
      </section>

      {writingVocabulary && (
        <HanziWritingPractice
          open
          onClose={() => setWritingVocabulary(null)}
          vocabulary={writingVocabulary}
          hanziDataEndpoint="/learn/api/hanzi"
          audioEndpoint="/learn/api/vocabulary"
        />
      )}
    </>
  );
}
