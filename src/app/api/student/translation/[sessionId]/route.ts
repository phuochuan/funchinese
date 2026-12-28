import { answerSchema, validateSubmission } from "@/lib/translation/contracts";
import { after } from "next/server";
import { ownedSession, publicSession, saveDraft } from "@/lib/translation/history";
import { parseBody, translationHandler } from "@/lib/translation/http";
import { submitTranslation } from "@/lib/translation/service";
import { TranslationError } from "@/lib/translation/errors";

export const runtime = "nodejs";
export const maxDuration = 120;
type Context = { params: Promise<{ sessionId: string }> };

export async function GET(_request: Request, context: Context) {
  return translationHandler(async (userId) => {
    const { sessionId } = await context.params;
    return publicSession(await ownedSession(userId, sessionId));
  });
}

export async function PATCH(request: Request, context: Context) {
  return translationHandler(async (userId) => {
    const { sessionId } = await context.params;
    const submission = await parseBody(request, answerSchema);
    await ownedSession(userId, sessionId);
    await saveDraft(userId, sessionId, submission);
    return { saved: true };
  });
}

export async function POST(request: Request, context: Context) {
  const asynchronous = new URL(request.url).searchParams.get("async") === "1";
  return translationHandler(async (userId) => {
    const { sessionId } = await context.params;
    const submission = await parseBody(request, answerSchema);
    try { validateSubmission(submission); }
    catch (error) { throw new TranslationError((error as Error).message); }
    return submitTranslation(userId, sessionId, submission, asynchronous ? after : undefined);
  }, asynchronous ? 202 : 200);
}
