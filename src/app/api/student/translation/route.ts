import { z } from "zod";
import { after } from "next/server";
import { directionSchema } from "@/lib/translation/contracts";
import { getTranslationProfile } from "@/lib/translation/context";
import { listHistory } from "@/lib/translation/history";
import { parseBody, translationHandler } from "@/lib/translation/http";
import { startTranslation } from "@/lib/translation/service";
import { createGenerationJob, pendingGeneration, runGenerationJob } from "@/lib/translation/jobs";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET(request: Request) {
  return translationHandler(async (userId) => {
    const page = z.coerce.number().int().min(1).max(1000).parse(new URL(request.url).searchParams.get("page") || 1);
    const [profile, history, pending] = await Promise.all([getTranslationProfile(userId), listHistory(userId, page), pendingGeneration(userId)]);
    return { profile, history, pendingGeneration: pending };
  });
}

export async function POST(request: Request) {
  const asynchronous = new URL(request.url).searchParams.get("async") === "1";
  return translationHandler(async (userId) => {
    const { direction } = await parseBody(request, z.object({ direction: directionSchema }).strict());
    if (asynchronous) {
      const { job, created } = await createGenerationJob(userId, direction);
      if (created) after(() => runGenerationJob(userId, job));
      return job;
    }
    return startTranslation(userId, direction);
  }, asynchronous ? 202 : 200);
}
