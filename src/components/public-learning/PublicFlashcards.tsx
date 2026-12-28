"use client";

import { appPath, appResourceUrl } from "@/lib/app-url";
/* eslint-disable @next/next/no-img-element -- vocabulary images may be short-lived signed URLs */

import { useEffect, useState } from "react";

type Card = {
  id: string;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaningVi: string;
  exampleSentence: string | null;
  exampleVi: string | null;
  imageUrls: string[];
  hskLevel: string;
};

const ratings = [
  { value: "again", label: "Chưa nhớ", className: "bg-red-50 text-red-700" },
  { value: "hard", label: "Khó", className: "bg-amber-50 text-amber-700" },
  { value: "good", label: "Đã nhớ", className: "bg-emerald-50 text-emerald-700" },
  { value: "easy", label: "Rất dễ", className: "bg-blue-50 text-blue-700" },
] as const;

export function PublicFlashcards() {
  const [level, setLevel] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let disposed = false;
    fetch(appPath(`/learn/api/flashcards${level ? `?level=${level}` : ""}`))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Không tải được flashcard");
        if (!disposed) setCards(data.cards);
      })
      .catch((cause) => !disposed && setError(cause instanceof Error ? cause.message : "Không tải được flashcard"))
      .finally(() => !disposed && setLoading(false));
    return () => { disposed = true; };
  }, [level]);

  const card = cards[index];
  const review = async (rating: typeof ratings[number]["value"]) => {
    if (!card) return;
    const response = await fetch(appPath("/learn/api/flashcards"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabularyId: card.id, rating }),
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Không lưu được kết quả"); return; }
    setFlipped(false);
    setIndex((current) => current + 1);
  };

  return (
    <div>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-slate-500">{cards.length ? `${Math.min(index + 1, cards.length)}/${cards.length}` : "Phiên ôn tập"}</p>
        <select value={level} onChange={(event) => { setLoading(true); setError(""); setIndex(0); setFlipped(false); setLevel(event.target.value); }} className="rounded-full border border-emerald-950/15 bg-white px-4 py-2 text-sm font-bold text-emerald-950">
          <option value="">Tất cả cấp độ</option>
          {[1, 2, 3, 4, 5, 6].map((item) => <option key={item} value={`HSK${item}`}>HSK {item}</option>)}
        </select>
      </div>
      {loading ? <div className="h-96 animate-pulse rounded-[2rem] bg-white" /> : error ? <div className="rounded-3xl bg-red-50 p-6 font-bold text-red-700">{error}</div> : !card ? (
        <div className="rounded-[2rem] border border-emerald-950/10 bg-white p-12 text-center"><p className="text-5xl">🎉</p><h2 className="mt-4 text-2xl font-extrabold text-emerald-950">Đã ôn xong phiên này</h2><p className="mt-2 text-slate-500">Quay lại khi có từ đến hạn hoặc chọn cấp độ khác.</p></div>
      ) : (
        <>
          <button type="button" onClick={() => setFlipped((value) => !value)} className="block min-h-[25rem] w-full rounded-[2rem] border border-emerald-950/10 bg-white p-8 text-center shadow-xl shadow-emerald-950/5 transition hover:-translate-y-1">
            {card.imageUrls[0] && <img src={appResourceUrl(card.imageUrls[0])} alt="" className="mx-auto mb-6 h-36 w-full max-w-md rounded-2xl object-cover" />}
            {!flipped ? <><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">{card.hskLevel.replace("HSK", "HSK ")}</span><p className="chinese-text mt-8 text-7xl font-black text-emerald-950">{card.hanzi}</p><p className="mt-4 text-lg font-bold text-emerald-700">{card.pinyin}</p><p className="mt-8 text-sm font-semibold text-slate-400">Chạm để xem nghĩa</p></> : <><p className="text-3xl font-black text-emerald-950">{card.meaningVi}</p>{card.hanViet && <p className="mt-3 italic text-slate-500">Hán Việt: {card.hanViet}</p>}{card.exampleSentence && <div className="mx-auto mt-8 max-w-xl rounded-2xl bg-slate-50 p-5"><p className="chinese-text text-xl">{card.exampleSentence}</p><p className="mt-2 text-sm text-slate-500">{card.exampleVi}</p></div>}</>}
          </button>
          {flipped && <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{ratings.map((rating) => <button key={rating.value} type="button" onClick={() => void review(rating.value)} className={`rounded-2xl px-4 py-3 text-sm font-extrabold ${rating.className}`}>{rating.label}</button>)}</div>}
        </>
      )}
    </div>
  );
}
