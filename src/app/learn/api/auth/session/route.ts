import { NextResponse } from "next/server";
import { getLearnerIdentity } from "@/lib/public-learning/auth";

export async function GET() {
  const learner = await getLearnerIdentity();
  if (!learner) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, learner });
}
