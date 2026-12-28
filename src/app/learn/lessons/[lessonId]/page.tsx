import Link from "next/link";
/* eslint-disable @next/next/no-img-element -- lesson images may be short-lived signed URLs */
import { notFound } from "next/navigation";
import { appResourceUrl } from "@/lib/app-url";
import { PublicLessonStudy } from "@/components/public-learning/PublicLessonStudy";
import { getPublishedPublicLesson } from "@/lib/public-learning/content";
import { requireLearner } from "@/lib/public-learning/auth";

type ContentBlock = { id?: string; type?: string; data?: Record<string, unknown> };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function LessonContent({ content }: { content: unknown }) {
  if (!content || typeof content !== "object") return null;
  const blocks = Array.isArray((content as { blocks?: unknown }).blocks)
    ? (content as { blocks: ContentBlock[] }).blocks
    : [];
  if (!blocks.length) return null;
  return (
    <section className="mt-9 space-y-4">
      <h2 className="text-3xl font-extrabold text-emerald-950">Nội dung bài học</h2>
      {blocks.map((block, index) => {
        const data = block.data ?? {};
        const key = block.id || `${block.type}-${index}`;
        if (block.type === "image" && text(data.url)) return <figure key={key} className="overflow-hidden rounded-3xl border border-emerald-950/10 bg-white"><img src={appResourceUrl(text(data.url))} alt={text(data.caption)} className="max-h-[34rem] w-full object-cover" />{text(data.caption) && <figcaption className="p-3 text-center text-sm text-slate-500">{text(data.caption)}</figcaption>}</figure>;
        if (block.type === "grammar") return <article key={key} className="rounded-3xl border border-blue-100 bg-blue-50/70 p-6"><p className="text-xs font-black uppercase tracking-[.16em] text-blue-700">Ngữ pháp</p><h3 className="mt-2 text-xl font-extrabold text-blue-950">{text(data.title)}</h3><p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700">{text(data.content)}</p>{text(data.example) && <p className="chinese-text mt-4 border-l-4 border-blue-300 pl-4 text-blue-900">{text(data.example)}</p>}</article>;
        return <article key={key} className="rounded-3xl border border-emerald-950/10 bg-white p-6"><h3 className="text-lg font-extrabold text-emerald-950">{text(data.title)}</h3><p className="mt-2 whitespace-pre-wrap leading-7 text-slate-700">{text(data.content) || text(data.text)}</p></article>;
      })}
    </section>
  );
}

export default async function PublicLessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  await requireLearner(`/learn/lessons/${lessonId}`);
  const lesson = await getPublishedPublicLesson(lessonId);
  if (!lesson) notFound();

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
      <Link href={`/learn/courses/${lesson.chapter.course.id}`} className="text-sm font-bold text-emerald-800 hover:underline">← {lesson.chapter.course.title}</Link>
      <header className="mt-6 rounded-[2rem] border border-emerald-950/10 bg-white p-7 sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-[.14em] text-emerald-700"><span>{lesson.chapter.course.hskLevel.replace("HSK", "HSK ")}</span><span>·</span><span>{lesson.durationMins} phút</span><span>·</span><span>{lesson.accessTier}</span></div>
        <h1 className="mt-4 font-serif text-4xl tracking-tight text-emerald-950 sm:text-6xl">{lesson.title}</h1>
        {lesson.titleChinese && <p className="chinese-text mt-4 text-2xl font-bold text-slate-700">{lesson.titleChinese} <span className="text-base font-medium text-slate-500">{lesson.pinyin}</span></p>}
      </header>
      <LessonContent content={lesson.content} />
      <PublicLessonStudy lessonId={lesson.id} vocabularies={lesson.vocabularies} />
    </main>
  );
}
