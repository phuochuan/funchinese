import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getPublicAdminIdentity } from "@/lib/public-learning/auth";
import { getRequestIp, isSameOriginMutation } from "@/lib/public-learning/request";

const schema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  accessTier: z.enum(["FREE", "PREMIUM"]),
  featured: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
});

export async function PUT(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getPublicAdminIdentity(["SUPER_ADMIN", "CONTENT_EDITOR"]);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu publication không hợp lệ" }, { status: 400 });
  const { courseId } = await params;
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, isPublished: true } });
  if (!course) return NextResponse.json({ error: "Không tìm thấy khóa học" }, { status: 404 });
  if (parsed.data.status === "PUBLISHED" && !course.isPublished) {
    return NextResponse.json({ error: "Khóa học nguồn V1 chưa được publish" }, { status: 409 });
  }
  const publication = await prisma.$transaction(async (tx) => {
    const updated = await tx.publicCoursePublication.upsert({
      where: { courseId },
      create: { courseId, ...parsed.data, publishedAt: parsed.data.status === "PUBLISHED" ? new Date() : null },
      update: { ...parsed.data, publishedAt: parsed.data.status === "PUBLISHED" ? new Date() : null },
      select: { status: true, accessTier: true, featured: true, sortOrder: true, publishedAt: true },
    });
    await tx.publicAuditLog.create({
      data: { actorLearnerId: admin.id, action: "course.publication.updated", entityType: "Course", entityId: courseId, metadata: parsed.data, ipAddress: getRequestIp(request) },
    });
    return updated;
  });
  return NextResponse.json({ publication });
}
