import type { Metadata } from "next";
import Link from "next/link";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { LearnerLogoutButton } from "@/components/public-learning/LearnerLogoutButton";

export const metadata: Metadata = {
  title: { default: "Tự học tiếng Trung", template: "%s | FunChinese" },
  description: "Học từ vựng, luyện chữ Hán và ôn HSK theo tiến độ của riêng bạn.",
};

export default async function PublicLearningLayout({ children }: { children: React.ReactNode }) {
  const learner = await getLearnerIdentity();

  return (
    <div className="min-h-screen bg-[#f7f5ed] text-slate-950">
      <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-[#f7f5ed]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
          <Link href="/learn" className="flex items-center gap-2 font-black tracking-tight text-emerald-950">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-800 font-serif text-lg text-white">福</span>
            <span>FunChinese Learn</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-bold text-slate-600 md:flex">
            <Link href="/learn/courses" className="hover:text-emerald-800">Khóa học</Link>
            {learner && <Link href="/learn/flashcards" className="hover:text-emerald-800">Flashcard</Link>}
            {learner && <Link href="/learn/quiz" className="hover:text-emerald-800">Quiz</Link>}
            {learner && <Link href="/learn/dashboard" className="hover:text-emerald-800">Tiến độ</Link>}
            {learner?.admin && <Link href="/learn/admin" className="hover:text-emerald-800">Quản trị</Link>}
          </nav>
          <div className="flex items-center gap-2">
            {learner ? (
              <>
                <Link href="/learn/dashboard" className="hidden text-sm font-bold text-emerald-950 sm:block">{learner.name}</Link>
                <LearnerLogoutButton />
              </>
            ) : (
              <>
                <Link href="/learn/login" className="rounded-full px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-50">Đăng nhập</Link>
                <Link href="/learn/register" className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-extrabold text-white hover:bg-emerald-900">Học miễn phí</Link>
              </>
            )}
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-emerald-950/10 py-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 text-sm text-slate-500 sm:flex-row lg:px-8">
          <p>© 2026 FunChinese · Mỗi ngày tiến một chút.</p>
          <Link href="/" className="font-semibold hover:text-emerald-800">Về hệ thống FunChinese hiện tại</Link>
        </div>
      </footer>
    </div>
  );
}
