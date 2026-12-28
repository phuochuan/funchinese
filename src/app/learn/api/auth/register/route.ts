import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createLearnerSession } from "@/lib/public-learning/auth";
import { consumePublicAuthAttempt } from "@/lib/public-learning/auth-rate-limit";
import { learnerRegistrationSchema } from "@/lib/public-learning/auth-validation";
import { isPublicLearningEnabled, publicLearningUnavailableMessage } from "@/lib/public-learning/config";
import { getRequestIp, getRequestUserAgent, isSameOriginMutation } from "@/lib/public-learning/request";

export async function POST(request: Request) {
  if (!isPublicLearningEnabled()) {
    return NextResponse.json({ error: publicLearningUnavailableMessage() }, { status: 503 });
  }
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ipAddress = getRequestIp(request);
  if (!consumePublicAuthAttempt(`register:${ipAddress ?? "unknown"}`)) {
    return NextResponse.json({ error: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." }, { status: 429 });
  }

  const parsed = learnerRegistrationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Thông tin đăng ký chưa hợp lệ." }, { status: 400 });
  }

  const existing = await prisma.learner.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "Email này đã được sử dụng." }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const learner = await prisma.learner.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      hskLevel: parsed.data.hskLevel ?? null,
    },
    select: { id: true, name: true, email: true },
  }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  });
  if (!learner) {
    return NextResponse.json({ error: "Email này đã được sử dụng." }, { status: 409 });
  }
  await createLearnerSession(learner.id, { ipAddress, userAgent: getRequestUserAgent(request) });

  return NextResponse.json({ learner }, { status: 201 });
}
