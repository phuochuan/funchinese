import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLearnerIdentity } from "@/lib/public-learning/auth";
import { isPublicVocabularyPublished } from "@/lib/public-learning/access";
import { isManagedMediaKey, resolveMediaUrl } from "@/lib/media-storage";

const LOCAL_AUDIO_PREFIX = "/audio/zh/";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ vocabId: string }> },
) {
  if (!await getLearnerIdentity()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { vocabId } = await params;
  if (!await isPublicVocabularyPublished(vocabId)) {
    return NextResponse.json({ error: "Không tìm thấy từ vựng" }, { status: 404 });
  }
  const vocabulary = await prisma.vocabulary.findUnique({ where: { id: vocabId }, select: { audioUrl: true } });
  if (vocabulary?.audioUrl && isManagedMediaKey(vocabulary.audioUrl)) {
    const url = await resolveMediaUrl(vocabulary.audioUrl);
    return url
      ? NextResponse.redirect(url)
      : NextResponse.json({ error: "Không tìm thấy audio" }, { status: 404 });
  }
  if (!vocabulary?.audioUrl?.startsWith(LOCAL_AUDIO_PREFIX)) {
    return NextResponse.json({ error: "Audio chưa sẵn sàng" }, { status: 404 });
  }
  const fileName = vocabulary.audioUrl.slice(LOCAL_AUDIO_PREFIX.length);
  if (!fileName || basename(fileName) !== fileName || !fileName.endsWith(".mp3")) {
    return NextResponse.json({ error: "Đường dẫn audio không hợp lệ" }, { status: 400 });
  }
  try {
    const audio = await readFile(join(process.cwd(), "public", "audio", "zh", fileName));
    return new NextResponse(audio, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return NextResponse.json({ error: "Không tìm thấy audio" }, { status: 404 });
  }
}

// Public learning never triggers paid TTS generation from an unaudited browser
// request. Missing audio is prepared by the content workflow instead.
export async function POST() {
  return NextResponse.json({ error: "Audio chưa sẵn sàng" }, { status: 404 });
}
