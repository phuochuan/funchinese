import { generationJob } from "@/lib/translation/jobs";
import { translationHandler } from "@/lib/translation/http";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  return translationHandler(async (userId) => {
    const { jobId } = await context.params;
    return generationJob(userId, jobId);
  });
}
