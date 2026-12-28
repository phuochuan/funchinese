import { PublicQuiz } from "@/components/public-learning/PublicQuiz";
import { requireLearner } from "@/lib/public-learning/auth";

export const metadata = { title: "Quiz từ vựng" };

export default async function PublicQuizPage() {
  await requireLearner("/learn/quiz");
  return <main className="mx-auto min-h-[75vh] max-w-3xl px-5 py-12 lg:px-8"><p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Luyện tập</p><h1 className="mt-3 font-serif text-5xl text-emerald-950">Quiz từ vựng</h1><p className="mb-9 mt-3 text-slate-600">Đáp án được giữ ở server và kết quả đúng/sai cập nhật lịch flashcard của bạn.</p><PublicQuiz /></main>;
}
