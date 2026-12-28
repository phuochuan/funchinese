import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPublicCourse } from "@/lib/public-learning/content";

export default async function PublicCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const course = await getPublishedPublicCourse(courseId);
  if (!course) notFound();

  const lessonCount = course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
  return (
    <main className="mx-auto max-w-6xl px-5 py-12 lg:px-8">
      <Link href="/learn/courses" className="text-sm font-bold text-emerald-800 hover:underline">← Tất cả khóa học</Link>
      <section className="mt-7 overflow-hidden rounded-[2rem] bg-emerald-950 p-8 text-white sm:p-12">
        <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-300">{course.hskLevel.replace("HSK", "HSK ")} · {course.accessTier}</p>
        <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-tight sm:text-6xl">{course.title}</h1>
        <p className="mt-5 max-w-2xl leading-7 text-emerald-50/75">{course.description || "Lộ trình tiếng Trung được biên soạn từ kho học liệu FunChinese."}</p>
        <p className="mt-8 text-sm font-bold text-emerald-200">{course.chapters.length} chương · {lessonCount} bài học</p>
      </section>

      <div className="mt-10 space-y-6">
        {course.chapters.map((chapter, chapterIndex) => (
          <section key={chapter.id} className="rounded-3xl border border-emerald-950/10 bg-white p-6 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[.15em] text-emerald-700">Chương {chapterIndex + 1}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-emerald-950">{chapter.title}</h2>
            <div className="mt-5 divide-y divide-slate-100">
              {chapter.lessons.map((lesson, lessonIndex) => (
                <Link key={lesson.id} href={`/learn/lessons/${lesson.id}`} className="flex items-center justify-between gap-4 py-4 hover:text-emerald-800">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-sm font-black text-emerald-800">{lessonIndex + 1}</span>
                    <div className="min-w-0"><h3 className="truncate font-bold">{lesson.title}</h3>{lesson.titleChinese && <p className="chinese-text mt-0.5 text-sm text-slate-500">{lesson.titleChinese} · {lesson.pinyin}</p>}</div>
                  </div>
                  <div className="shrink-0 text-right text-xs font-semibold text-slate-400"><p>{lesson.durationMins} phút</p><p>{lesson.publicPublication?.accessTier === "PREMIUM" ? "Premium" : "Miễn phí"}</p></div>
                </Link>
              ))}
              {!chapter.lessons.length && <p className="py-4 text-sm text-slate-500">Chưa có bài học được duyệt công khai.</p>}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
