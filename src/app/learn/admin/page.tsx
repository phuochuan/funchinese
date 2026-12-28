import { requirePublicAdmin } from "@/lib/public-learning/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Public Admin" };

export default async function PublicAdminPage() {
  await requirePublicAdmin();
  const [learners, publishedCourses, publishedLessons, activeSessions] = await Promise.all([
    prisma.learner.count({ where: { status: "ACTIVE" } }),
    prisma.publicCoursePublication.count({ where: { status: "PUBLISHED" } }),
    prisma.publicLessonPublication.count({ where: { status: "PUBLISHED" } }),
    prisma.learnerSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
  ]);
  const stats = [{ label: "Người học", value: learners }, { label: "Khóa công khai", value: publishedCourses }, { label: "Bài công khai", value: publishedLessons }, { label: "Phiên còn hạn", value: activeSessions }];
  return <main><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Sản phẩm public learning</p><h1 className="mt-2 text-4xl font-black text-slate-950">Tổng quan vận hành</h1><p className="mt-3 text-slate-600">Admin này tách biệt hoàn toàn với `/admin` của giáo viên V1.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-3xl font-black text-emerald-800">{stat.value}</p><p className="mt-1 text-sm font-semibold text-slate-500">{stat.label}</p></div>)}</div></main>;
}
