import Link from "next/link";
import { appResourceUrl } from "@/lib/app-url";
/* eslint-disable @next/next/no-img-element -- catalog thumbnails may be short-lived signed URLs */
import { listPublishedPublicCourses } from "@/lib/public-learning/content";

export const metadata = { title: "Khóa học HSK" };

export default async function PublicCoursesPage() {
  const courses = await listPublishedPublicCourses();
  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-5 py-14 lg:px-8">
      <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Kho học liệu công khai</p>
      <h1 className="mt-3 font-serif text-5xl tracking-tight text-emerald-950">Lộ trình HSK</h1>
      <p className="mt-4 max-w-2xl leading-7 text-slate-600">Chỉ những khóa học đã được admin public learning duyệt mới xuất hiện tại đây.</p>

      {courses.length ? (
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <Link key={course.id} href={`/learn/courses/${course.id}`} className="group overflow-hidden rounded-3xl border border-emerald-950/10 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
              {course.thumbnail ? <img src={appResourceUrl(course.thumbnail)} alt="" className="h-44 w-full object-cover" /> : <div className="grid h-44 place-items-center bg-gradient-to-br from-emerald-700 to-emerald-950 font-serif text-7xl text-white/90">{course.hskLevel.slice(-1)}</div>}
              <div className="p-6">
                <div className="flex justify-between gap-3"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">{course.hskLevel.replace("HSK", "HSK ")}</span><span className="text-xs font-bold text-slate-400">{course.accessTier === "FREE" ? "Miễn phí" : "Premium"}</span></div>
                <h2 className="mt-5 text-xl font-extrabold group-hover:text-emerald-800">{course.title}</h2>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{course.description || "Học theo lộ trình được xây dựng từ kho nội dung FunChinese."}</p>
                <p className="mt-5 text-sm font-bold text-emerald-800">{course.lessonCount} bài · {course.durationMins} phút</p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-3xl border border-dashed border-emerald-900/20 bg-white/60 p-12 text-center">
          <h2 className="text-lg font-extrabold text-emerald-950">Chưa phát hành khóa học</h2>
          <p className="mt-2 text-sm text-slate-600">Publication layer đang đóng mặc định để không lộ nội dung nội bộ.</p>
        </div>
      )}
    </main>
  );
}
