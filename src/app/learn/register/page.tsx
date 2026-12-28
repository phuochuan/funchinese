import { redirect } from "next/navigation";
import { LearnerAuthForm } from "@/components/public-learning/LearnerAuthForm";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isPublicLearningEnabled } from "@/lib/public-learning/config";

export const metadata = { title: "Đăng ký học" };

export default async function LearnerRegisterPage() {
  if (await getLearnerIdentity()) redirect("/learn/dashboard");

  return (
    <main className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-7xl place-items-center px-5 py-16 lg:px-8">
      <section className="w-full max-w-md rounded-[2rem] border border-emerald-950/10 bg-white p-7 shadow-xl shadow-emerald-950/5 sm:p-10">
        <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Tài khoản miễn phí</p>
        <h1 className="mt-3 font-serif text-4xl text-emerald-950">Bắt đầu từ hôm nay</h1>
        <p className="mb-8 mt-3 text-sm leading-6 text-slate-600">Tiến độ, flashcard và lịch sử luyện chữ được lưu riêng cho bạn.</p>
        <LearnerAuthForm mode="register" returnTo="/learn/dashboard" enabled={isPublicLearningEnabled()} />
      </section>
    </main>
  );
}
