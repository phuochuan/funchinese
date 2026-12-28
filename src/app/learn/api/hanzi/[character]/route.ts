import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getLearnerIdentity } from "@/lib/public-learning/auth";

const HAN_CHARACTER = /^\p{Script=Han}$/u;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ character: string }> },
) {
  if (!await getLearnerIdentity()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const character = (await params).character.normalize("NFC");
  if (!HAN_CHARACTER.test(character)) {
    return NextResponse.json({ error: "Ký tự Hán không hợp lệ" }, { status: 400 });
  }
  try {
    const data = await readFile(
      path.join(
        /* turbopackIgnore: true */ process.cwd(),
        "node_modules",
        "hanzi-writer-data",
        `${character}.json`,
      ),
      "utf8",
    );
    return new NextResponse(data, {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return NextResponse.json({ error: "Không có dữ liệu nét cho ký tự này" }, { status: 404 });
  }
}
