import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getPublicAdminIdentity } from "@/lib/public-learning/auth";
import { getRequestIp, isSameOriginMutation } from "@/lib/public-learning/request";

const schema = z.object({
  courseId: z.string().min(1),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  accessTier: z.enum(["FREE", "PREMIUM"]),
  sortOrder: z.number().int().min(0).max(10000),
});

export async function PUT(request: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getPublicAdminIdentity(["SUPER_ADMIN", "CONTENT_EDITOR"]);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu publication không hợp lệ" }, { status: 400 });
  const { lessonId } = await params;
  const lesson = await prisma.lesson.findFirst({ where: { id: lessonId, chapter: { courseId: parsed.data.courseId } }, select: { id: true, isPublished: true } });
  if (!lesson) return NextResponse.json({ error: "Không tìm thấy bài học" }, { status: 404 });
  if (parsed.data.status === "PUBLISHED" && !lesson.isPublished) return NextResponse.json({ error: "Bài học nguồn V1 chưa được publish" }, { status: 409 });
  const values = {
    status: parsed.data.status,
    accessTier: parsed.data.accessTier,
    sortOrder: parsed.data.sortOrder,
  };
  const publication = await prisma.$transaction(async (tx) => {
    const updated = await tx.publicLessonPublication.upsert({
      where: { lessonId },
      create: { lessonId, ...values, publishedAt: values.status === "PUBLISHED" ? new Date() : null },
      update: { ...values, publishedAt: values.status === "PUBLISHED" ? new Date() : null },
      select: { status: true, accessTier: true, sortOrder: true, publishedAt: true },
    });
    await tx.publicAuditLog.create({ data: { actorLearnerId: admin.id, action: "lesson.publication.updated", entityType: "Lesson", entityId: lessonId, metadata: values, ipAddress: getRequestIp(request) } });
    return updated;
  });
  return NextResponse.json({ publication });
}
