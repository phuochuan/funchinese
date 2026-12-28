import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createLearnerSession } from "@/lib/public-learning/auth";
import { consumePublicAuthAttempt } from "@/lib/public-learning/auth-rate-limit";
import { learnerLoginSchema } from "@/lib/public-learning/auth-validation";
import { isPublicLearningEnabled, publicLearningUnavailableMessage } from "@/lib/public-learning/config";
import { getRequestIp, getRequestUserAgent, isSameOriginMutation } from "@/lib/public-learning/request";

const INVALID_LOGIN = "Email hoặc mật khẩu không đúng.";

export async function POST(request: Request) {
  if (!isPublicLearningEnabled()) {
    return NextResponse.json({ error: publicLearningUnavailableMessage() }, { status: 503 });
  }
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ipAddress = getRequestIp(request);
  const parsed = learnerLoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: INVALID_LOGIN }, { status: 401 });
  if (!consumePublicAuthAttempt(`login:${ipAddress ?? "unknown"}:${parsed.data.email}`)) {
    return NextResponse.json({ error: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." }, { status: 429 });
  }

  const learner = await prisma.learner.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, name: true, email: true, passwordHash: true, status: true },
  });
  if (!learner || learner.status !== "ACTIVE" || !await bcrypt.compare(parsed.data.password, learner.passwordHash)) {
    return NextResponse.json({ error: INVALID_LOGIN }, { status: 401 });
  }

  await createLearnerSession(learner.id, { ipAddress, userAgent: getRequestUserAgent(request) });
  return NextResponse.json({ learner: { id: learner.id, name: learner.name, email: learner.email } });
}
