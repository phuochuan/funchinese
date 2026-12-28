import { NextResponse } from "next/server";
import { revokeCurrentLearnerSession } from "@/lib/public-learning/auth";
import { isSameOriginMutation } from "@/lib/public-learning/request";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  await revokeCurrentLearnerSession();
  return NextResponse.json({ ok: true });
}
