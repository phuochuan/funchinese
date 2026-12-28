import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { TranslationError } from "./errors";

export async function translationHandler(action: (userId: string) => Promise<unknown>, status = 200) {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new TranslationError("Bạn cần đăng nhập.", 401);
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }, select: { id: true, role: true, enabled: true },
    });
    if (!user) throw new TranslationError("Không tìm thấy tài khoản.", 404);
    if (!user.enabled || user.role !== "student") throw new TranslationError("Chức năng dành cho học sinh.", 403);
    return NextResponse.json(await action(user.id), { status, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof TranslationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ hoặc vượt quá độ dài cho phép." }, { status: 400 });
    }
    console.error("[Translation] Request failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Chưa thể xử lý yêu cầu. Bạn thử lại nhé." }, { status: 500 });
  }
}

export async function parseBody<T>(request: Request, schema: z.ZodType<T>) {
  const limit = 48_000;
  if (Number(request.headers.get("content-length")) > limit) throw new TranslationError("Bài làm vượt quá độ dài cho phép.", 413);
  if (!request.body) throw new TranslationError("Dữ liệu bài làm không hợp lệ.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new TranslationError("Bài làm vượt quá độ dài cho phép.", 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  return schema.parse(JSON.parse(text));
}
