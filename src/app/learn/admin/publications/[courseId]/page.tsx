import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminLessonPublicationList } from "@/components/public-learning/AdminLessonPublicationList";
import { requirePublicAdmin } from "@/lib/public-learning/auth";
import { prisma } from "@/lib/prisma";

export default async function PublicLessonPublicationsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const admin = await requirePublicAdmin();
  const { courseId } = await params;
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, chapters: { orderBy: { sortOrder: "asc" }, select: { lessons: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, isPublished: true, publicPublication: { select: { status: true, accessTier: true, sortOrder: true } } } } } } },
  });
  if (!course) notFound();
  const rows = course.chapters.flatMap((chapter) => chapter.lessons);
  const canEdit = admin.admin?.role === "SUPER_ADMIN" || admin.admin?.role === "CONTENT_EDITOR";
  return <main><Link href="/learn/admin/publications" className="text-sm font-bold text-emerald-700">← Danh sách khóa học</Link><h1 className="mt-4 text-4xl font-black text-slate-950">{course.title}</h1><p className="mb-7 mt-3 text-slate-600">Chỉ bài học vừa published ở V1 vừa được duyệt tại đây mới xuất hiện với người học public.</p><AdminLessonPublicationList courseId={course.id} initialRows={rows} canEdit={canEdit} /></main>;
}
