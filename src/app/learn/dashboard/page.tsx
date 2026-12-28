import Link from "next/link";
import { requireLearner } from "@/lib/public-learning/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Tiến độ của tôi" };

export default async function LearnerDashboardPage() {
  const learner = await requireLearner("/learn/dashboard");
  const [completedLessons, dueWords, recent] = await Promise.all([
    prisma.learnerLessonProgress.count({ where: { learnerId: learner.id, completed: true } }),
    prisma.learnerVocabularyProgress.count({ where: { learnerId: learner.id, nextReviewAt: { lte: new Date() } } }),
    prisma.learnerLessonProgress.findMany({
      where: { learnerId: learner.id },
      orderBy: { lastViewedAt: "desc" },
      take: 5,
      select: { completed: true, lastViewedAt: true, lesson: { select: { id: true, title: true, chapter: { select: { course: { select: { title: true } } } } } } },
    }),
  ]);

  return (
    <main className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 lg:px-8">
      <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Tiến độ cá nhân</p>
      <h1 className="mt-3 font-serif text-5xl text-emerald-950">Chào {learner.name}</h1>
      <p className="mt-3 text-slate-600">Mỗi phiên học ngắn đều được lưu trong không gian public learning riêng của bạn.</p>

      <div className="mt-9 grid gap-4 sm:grid-cols-3">
        {[{ label: "Tổng XP", value: learner.xp, icon: "bolt" }, { label: "Chuỗi ngày", value: learner.streakDays, icon: "local_fire_department" }, { label: "Bài hoàn thành", value: completedLessons, icon: "task_alt" }].map((item) => (
          <div key={item.label} className="rounded-3xl border border-emerald-950/10 bg-white p-6"><span className="material-symbols-outlined text-emerald-700">{item.icon}</span><p className="mt-5 text-3xl font-black text-emerald-950">{item.value}</p><p className="mt-1 text-sm font-semibold text-slate-500">{item.label}</p></div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <section className="rounded-3xl border border-emerald-950/10 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold text-emerald-950">Học gần đây</h2><Link href="/learn/courses" className="text-sm font-bold text-emerald-700">Chọn khóa học →</Link></div>
          <div className="mt-4 divide-y divide-slate-100">
            {recent.map((item) => <Link key={item.lesson.id} href={`/learn/lessons/${item.lesson.id}`} className="flex items-center justify-between gap-3 py-4"><div><p className="font-bold">{item.lesson.title}</p><p className="text-xs text-slate-500">{item.lesson.chapter.course.title}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${item.completed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{item.completed ? "Đã xong" : "Đang học"}</span></Link>)}
            {!recent.length && <p className="py-8 text-center text-sm text-slate-500">Bạn chưa mở bài học nào.</p>}
          </div>
        </section>
        <aside className="rounded-3xl bg-emerald-900 p-7 text-white">
          <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-300">Ôn tập hôm nay</p>
          <p className="mt-4 text-5xl font-black">{dueWords}</p>
          <p className="mt-2 text-sm leading-6 text-emerald-50/75">từ đang đến hạn ôn theo lịch flashcard của riêng bạn.</p>
          <Link href="/learn/flashcards" className="mt-7 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-emerald-900">Bắt đầu ôn</Link>
        </aside>
      </div>
    </main>
  );
}
