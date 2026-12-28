import Link from "next/link";
import { listPublishedPublicCourses } from "@/lib/public-learning/content";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isPublicLearningEnabled } from "@/lib/public-learning/config";

export default async function PublicLearningHome() {
  const [learner, courses] = await Promise.all([getLearnerIdentity(), listPublishedPublicCourses()]);
  const enabled = isPublicLearningEnabled();

  return (
    <main>
      {!enabled && (
        <div className="border-b border-amber-300 bg-amber-50 px-5 py-3 text-center text-sm font-bold text-amber-900">
          Bản xem trước kỹ thuật — dữ liệu người học chưa được kích hoạt.
        </div>
      )}
      <section className="relative overflow-hidden px-5 py-20 sm:py-28 lg:px-8">
        <div className="pointer-events-none absolute -right-20 top-0 select-none font-serif text-[24rem] leading-none text-emerald-900/[0.04]">學</div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.15fr_.85fr]">
          <div>
            <p className="mb-5 text-xs font-black uppercase tracking-[0.22em] text-emerald-700">Tự học tiếng Trung cho người Việt</p>
            <h1 className="max-w-3xl font-serif text-5xl font-medium leading-[.98] tracking-[-.045em] text-emerald-950 sm:text-7xl">
              Học đúng thứ mình cần, ôn đúng lúc mình quên.
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-600">
              Khám phá kho học liệu HSK của FunChinese, ghi nhớ từ vựng bằng flashcard và luyện từng nét chữ Hán theo tiến độ riêng.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={learner ? "/learn/dashboard" : "/learn/register"} className="rounded-full bg-emerald-800 px-7 py-3.5 font-extrabold text-white shadow-lg shadow-emerald-950/10 hover:bg-emerald-900">
                {learner ? "Tiếp tục học" : "Bắt đầu miễn phí"}
              </Link>
              <Link href="/learn/courses" className="rounded-full border border-emerald-950/15 bg-white/70 px-7 py-3.5 font-extrabold text-emerald-950 hover:bg-white">Xem lộ trình HSK</Link>
            </div>
          </div>
          <div className="rotate-2 rounded-[2.5rem] border border-emerald-900/10 bg-white/80 p-7 shadow-2xl shadow-emerald-950/10 backdrop-blur sm:p-10">
            <div className="rounded-3xl border border-emerald-900/10 p-8 text-center">
              <p className="font-bold tracking-widest text-emerald-700">xué xí</p>
              <p className="my-6 font-serif text-8xl text-emerald-950">学习</p>
              <p className="text-lg font-bold text-slate-700">học tập · học hỏi</p>
              <div className="mx-auto mt-8 h-2 max-w-xs overflow-hidden rounded-full bg-slate-100"><div className="h-full w-2/3 rounded-full bg-amber-400" /></div>
              <p className="mt-3 text-xs font-semibold text-slate-500">Mục tiêu hôm nay · 12/20 từ</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-emerald-950/10 bg-white/45 px-5 py-20 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-700">Lộ trình đang mở</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight text-emerald-950">Học liệu được chọn lọc để công khai</h2>
            </div>
            <Link href="/learn/courses" className="font-bold text-emerald-800 hover:underline">Xem tất cả →</Link>
          </div>
          {courses.length ? (
            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 3).map((course) => (
                <Link key={course.id} href={`/learn/courses/${course.id}`} className="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                  <div className="flex items-center justify-between"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">{course.hskLevel.replace("HSK", "HSK ")}</span><span className="text-xs font-bold text-slate-400">{course.accessTier}</span></div>
                  <h3 className="mt-6 text-xl font-extrabold text-slate-900">{course.title}</h3>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{course.description || "Lộ trình học tiếng Trung theo cấp độ HSK."}</p>
                  <p className="mt-6 text-sm font-bold text-emerald-800">{course.lessonCount} bài · {course.durationMins} phút</p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-3xl border border-dashed border-emerald-900/20 bg-white/60 p-10 text-center text-slate-600">
              Chưa có khóa học nào được duyệt để công khai. Admin mới sẽ phát hành nội dung qua publication workflow.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
