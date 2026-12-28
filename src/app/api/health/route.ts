import packageMetadata from "../../../../package.json";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function applicationCommit(): string {
  return process.env.APP_COMMIT_SHA
    ?? process.env.VERCEL_GIT_COMMIT_SHA
    ?? process.env.GIT_COMMIT_SHA
    ?? "unknown";
}

export async function GET() {
  let database: "connected" | "unavailable" = "connected";

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }

  const healthy = database === "connected";
  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      version: process.env.APP_VERSION ?? packageMetadata.version,
      commit: applicationCommit(),
      database,
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
