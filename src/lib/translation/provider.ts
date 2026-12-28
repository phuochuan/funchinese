import "server-only";
import { z } from "zod";
import type { Usage } from "./contracts";
import { TranslationError } from "./errors";

type ProviderResponse = {
  status?: string;
  model?: string;
  output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
};

export async function structuredResponse<T>(
  operation: "generation" | "evaluation", userId: string, instructions: string,
  input: unknown, schema: z.ZodType<T>, timeoutMs = 90_000,
): Promise<{ data: T; usage: Usage }> {
  const key = process.env.OPENAI_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new TranslationError("Chức năng luyện dịch chưa được cấu hình AI.", 503);
  const startedAt = Date.now();
  try {
    const jsonSchema = z.toJSONSchema(schema);
    delete jsonSchema.$schema;
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-6-luna", instructions, input: JSON.stringify(input),
        reasoning: { effort: operation === "generation" ? "low" : "none" }, store: false,
        text: { format: { type: "json_schema", name: `translation_${operation}`, strict: true, schema: jsonSchema } },
        max_output_tokens: operation === "generation" ? 4500 : 9000,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null) as { error?: { code?: string; type?: string; param?: string } } | null;
      console.error("[Translation] Provider error", {
        operation, status: response.status, code: detail?.error?.code, type: detail?.error?.type, param: detail?.error?.param,
      });
      throw new TranslationError("AI đang bận. Bài làm của bạn vẫn được giữ, hãy thử lại sau nhé.", 503);
    }
    const payload = await response.json() as ProviderResponse;
    const usage: Usage = {
      model: payload.model || "gpt-6-luna", inputTokens: payload.usage?.input_tokens ?? 0,
      outputTokens: payload.usage?.output_tokens ?? 0, totalTokens: payload.usage?.total_tokens ?? 0,
    };
    console.info("[Translation] AI usage", { operation, userId, ...usage, durationMs: Date.now() - startedAt, status: payload.status });
    if (payload.status !== "completed") throw new Error("Incomplete output");
    const output = payload.output?.filter((item) => item.type === "message")
      .flatMap((item) => item.content ?? []).filter((item) => item.type === "output_text")
      .map((item) => item.text ?? "").join("") || "";
    return { data: schema.parse(JSON.parse(output)), usage };
  } catch (error) {
    if (error instanceof TranslationError) throw error;
    console.error("[Translation] Invalid or unavailable AI response", { operation, error: error instanceof Error ? error.name : "unknown" });
    throw new TranslationError("Chưa nhận được kết quả AI hợp lệ. Bạn thử lại nhé; bài làm vẫn được giữ.", 502);
  }
}
