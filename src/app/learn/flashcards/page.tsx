import { PublicFlashcards } from "@/components/public-learning/PublicFlashcards";
import { requireLearner } from "@/lib/public-learning/auth";

export const metadata = { title: "Flashcard" };

export default async function PublicFlashcardsPage() {
  await requireLearner("/learn/flashcards");
  return (
    <main className="mx-auto min-h-[75vh] max-w-4xl px-5 py-12 lg:px-8">
      <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Ôn tập thông minh</p>
      <h1 className="mt-3 font-serif text-5xl text-emerald-950">Flashcard của bạn</h1>
      <p className="mb-9 mt-3 text-slate-600">Từ mới và từ đến hạn được lấy từ các bài học đã phát hành công khai.</p>
      <PublicFlashcards />
    </main>
  );
}
