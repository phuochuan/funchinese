import { redirect } from "next/navigation";
import { LearnerAuthForm } from "@/components/public-learning/LearnerAuthForm";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { safeLearnerReturnTo } from "@/lib/public-learning/auth-validation";
import { isPublicLearningEnabled } from "@/lib/public-learning/config";

export const metadata = { title: "Đăng nhập" };

export default async function LearnerLoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const returnTo = safeLearnerReturnTo((await searchParams).returnTo);
  if (await getLearnerIdentity()) redirect(returnTo);

  return (
    <main className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-7xl place-items-center px-5 py-16 lg:px-8">
      <section className="w-full max-w-md rounded-[2rem] border border-emerald-950/10 bg-white p-7 shadow-xl shadow-emerald-950/5 sm:p-10">
        <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Chào mừng trở lại</p>
        <h1 className="mt-3 font-serif text-4xl text-emerald-950">Tiếp tục hành trình học</h1>
        <p className="mb-8 mt-3 text-sm leading-6 text-slate-600">Đây là tài khoản người học công khai, tách biệt với tài khoản lớp học FunChinese hiện tại.</p>
        <LearnerAuthForm mode="login" returnTo={returnTo} enabled={isPublicLearningEnabled()} />
      </section>
    </main>
  );
}
