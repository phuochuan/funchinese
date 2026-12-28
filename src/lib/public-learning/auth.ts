import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  PUBLIC_LEARNING_SESSION_COOKIE,
  PUBLIC_LEARNING_SESSION_DAYS,
  isPublicLearningEnabled,
} from "@/lib/public-learning/config";

export type PublicAdminRoleName = "SUPER_ADMIN" | "CONTENT_EDITOR" | "SUPPORT" | "ANALYST";

export type LearnerIdentity = {
  id: string;
  email: string;
  name: string;
  hskLevel: string | null;
  xp: number;
  streakDays: number;
  admin: { role: PublicAdminRoleName } | null;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createLearnerSession(
  learnerId: string,
  metadata: { ipAddress: string | null; userAgent: string | null },
) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + PUBLIC_LEARNING_SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.learnerSession.create({
    data: {
      learnerId,
      tokenHash: hashToken(token),
      expiresAt,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(PUBLIC_LEARNING_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/learn",
    expires: expiresAt,
  });
}

export async function revokeCurrentLearnerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PUBLIC_LEARNING_SESSION_COOKIE)?.value;
  cookieStore.delete({ name: PUBLIC_LEARNING_SESSION_COOKIE, path: "/learn" });
  if (!token || !isPublicLearningEnabled()) return;

  await prisma.learnerSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  }).catch(() => undefined);
}

export async function getLearnerIdentity(): Promise<LearnerIdentity | null> {
  if (!isPublicLearningEnabled()) return null;
  const token = (await cookies()).get(PUBLIC_LEARNING_SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.learnerSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      revokedAt: true,
      lastSeenAt: true,
      learner: {
        select: {
          id: true,
          email: true,
          name: true,
          status: true,
          hskLevel: true,
          xp: true,
          streakDays: true,
          adminMembership: { select: { role: true, enabled: true } },
        },
      },
    },
  }).catch(() => null);

  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.learner.status !== "ACTIVE") {
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    void prisma.learnerSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    }).catch(() => undefined);
  }

  return {
    id: session.learner.id,
    email: session.learner.email,
    name: session.learner.name,
    hskLevel: session.learner.hskLevel,
    xp: session.learner.xp,
    streakDays: session.learner.streakDays,
    admin: session.learner.adminMembership?.enabled
      ? { role: session.learner.adminMembership.role }
      : null,
  };
}

export async function requireLearner(returnTo = "/learn/dashboard") {
  const learner = await getLearnerIdentity();
  if (!learner) redirect(`/learn/login?returnTo=${encodeURIComponent(returnTo)}`);
  return learner;
}

export async function requirePublicAdmin(
  roles: PublicAdminRoleName[] = [
    "SUPER_ADMIN",
    "CONTENT_EDITOR",
    "SUPPORT",
    "ANALYST",
  ],
) {
  const learner = await getLearnerIdentity();
  if (!learner) redirect("/learn/login?returnTo=%2Flearn%2Fadmin");
  if (!learner.admin || !roles.includes(learner.admin.role)) redirect("/learn/dashboard");
  return learner;
}

export async function getPublicAdminIdentity(roles: PublicAdminRoleName[]) {
  const learner = await getLearnerIdentity();
  if (!learner?.admin || !roles.includes(learner.admin.role)) return null;
  return learner;
}
