import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type TrackedSessionStatus = {
  expiresAt: Date;
};

function unauthorized() {
  return NextResponse.json(
    { error: "Unauthorized", code: "SESSION_EXPIRED" },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.sessionInvalid) return unauthorized();

  let expiresAt = new Date(session.expires);
  let tracked = false;

  if (session.loginSessionId) {
    const [loginSession] = await prisma.$queryRaw<TrackedSessionStatus[]>`
      SELECT "expiresAt" AT TIME ZONE 'Asia/Ho_Chi_Minh' AS "expiresAt"
      FROM user_login_sessions
      WHERE id = ${session.loginSessionId}
        AND "userId" = ${session.user.id}
        AND "logoutAt" IS NULL
        AND "revokedAt" IS NULL
        AND "expiresAt" > NOW()
      LIMIT 1
    `;

    if (!loginSession) return unauthorized();
    expiresAt = loginSession.expiresAt;
    tracked = true;
  }

  const serverTime = new Date();
  if (Number.isNaN(expiresAt.getTime()) || expiresAt <= serverTime) return unauthorized();

  return NextResponse.json(
    {
      status: "valid",
      tracked,
      expiresAt: expiresAt.toISOString(),
      serverTime: serverTime.toISOString(),
      remainingSeconds: Math.max(0, Math.floor((expiresAt.getTime() - serverTime.getTime()) / 1000)),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
