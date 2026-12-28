import { VocabularyRefinementError } from "./errors";
import {
  LEARNING_ITEM_TYPES,
  type LearningItemTypeValue,
  type ParsedVocabulary,
} from "./types";

const OPENAI_URL = "https://api.openai.com/v1/responses";
const MAX_ITEMS_PER_REQUEST = 30;
const CHINESE_CHARACTER = /[\u3400-\u4DBF\u4E00-\u9FFF]/u;

interface RefinementItem {
  id: string;
  chinese: string;
  pinyin: string | null;
  meaning: string | null;
  contentType: LearningItemTypeValue;
  page: number;
  lines: number[];
}

interface VocabularyRefinement {
  sourceIds?: unknown;
  sourcePage?: unknown;
  sourceLines?: unknown;
  contentType?: unknown;
  chinese?: unknown;
  pinyin?: unknown;
  meaning?: unknown;
}

interface OpenAIResponse {
  status?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}

const LEARNING_ITEMS_FORMAT = {
  type: "json_schema",
  name: "vocabulary_import",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["learningItems"],
    properties: {
      learningItems: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["sourceIds", "sourcePage", "sourceLines", "contentType", "chinese", "pinyin", "meaning"],
          properties: {
            sourceIds: { type: "array", items: { type: "string" } },
            sourcePage: { type: "integer" },
            sourceLines: { type: "array", items: { type: "integer" } },
            contentType: { type: "string", enum: [...LEARNING_ITEM_TYPES] },
            chinese: { type: "string" },
            pinyin: { type: "string", minLength: 1 },
            meaning: { type: "string", minLength: 1 },
          },
        },
      },
    },
  },
};

export interface OpenAIRefinerOptions {
  apiKey?: string;
  model?: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
  sourcePages?: Array<{ page: number; text: string }>;
  onProgress?: (progress: { completed: number; total: number }) => void | Promise<void>;
  onSkippedPages?: (pages: number[]) => void | Promise<void>;
}

function numberPageLines(text: string): string {
  return text
    .split(/\r?\n/gu)
    .map((line, index) => `${index + 1}: ${line}`)
    .join("\n");
}

function buildMessages(items: RefinementItem[], sourcePages: Array<{ page: number; text: string }>) {
  const pageContext = sourcePages
    .map((page) => `--- PAGE ${page.page} ---\n${numberPageLines(page.text)}`)
    .join("\n");
  return [
    {
      role: "system",
      content: `Bạn là chuyên gia từ điển Trung–Việt và giáo viên HSK.
Hãy phân đoạn và chuẩn hóa learning item từ PDF. Learning item có 4 loại:
- WORD: một từ vựng đơn.
- PHRASE: cụm từ/cách nói cố định.
- SENTENCE: một câu hoàn chỉnh, kể cả câu bị xuống nhiều dòng.
- GRAMMAR: cấu trúc hoặc mẫu ngữ pháp như "一边……一边……".
Bạn ĐƯỢC PHÉP ghép nhiều candidate/source line thành một item hoặc tách một candidate thành nhiều item khi bố cục PDF yêu cầu. Không được cắt câu chỉ vì xuống dòng.
Mỗi kết quả phải có sourceIds, sourcePage và sourceLines để truy vết. Chỉ lấy nội dung thật trong source page; bỏ heading, số trang và trang trí.
Candidate chỉ là gợi ý chưa kiểm chứng. Pinyin và meaning do parser ghép theo khoảng cách có thể SAI; hãy tự đọc lại toàn bộ raw text của trang để quyết định. Bỏ các tiêu đề mẫu như 扩展环节, watermark và mảnh chữ vô nghĩa do OCR.
Với câu bị chia thành nhiều dòng, phải ghép thành câu hoàn chỉnh trước khi dịch. Dấu phẩy không phải điểm kết thúc câu.
Không ghép nội dung của các trang khác nhau. Một SENTENCE là một câu, không ghép nhiều câu độc lập thành một đoạn văn.
Giữ nguyên thứ tự đọc. Chỉ sửa chữ Hán khi chắc chắn đó là lỗi trích xuất/OCR.
Pinyin phải dùng chữ thường, dấu thanh đúng trên nguyên âm (ví dụ: nǐ hǎo), cách nhau theo âm tiết.
Với WORD/PHRASE/SENTENCE, meaning là nghĩa hoặc bản dịch tự nhiên bằng tiếng Việt. Với GRAMMAR, meaning là giải thích ngắn gọn cách dùng/công thức.
Mỗi item bắt buộc có pinyin và nghĩa tiếng Việt đầy đủ, không null/rỗng, không dùng chuỗi dấu gạch làm placeholder, không chép chữ Trung vào trường nghĩa tiếng Việt. Nếu không xác định được nội dung thật thì bỏ item đó.
Chỉ trả về JSON object theo schema đã cung cấp.`,
    },
    {
      role: "user",
      content: `Candidate do parser tìm được:\n${JSON.stringify(items)}\n\nRaw text có đánh số dòng:\n${pageContext}`,
    },
  ];
}

function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s+/gu, " ").slice(0, maxLength);
  return cleaned || null;
}

function asLearningItemType(value: unknown, fallback: LearningItemTypeValue): LearningItemTypeValue {
  return typeof value === "string" && LEARNING_ITEM_TYPES.includes(value as LearningItemTypeValue)
    ? value as LearningItemTypeValue
    : fallback;
}

function cleanNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is number => Number.isInteger(item) && item > 0))].slice(0, 100);
}

function applyRefinements(
  originals: ParsedVocabulary[],
  refinements: VocabularyRefinement[],
  offset: number,
): ParsedVocabulary[] {
  const originalById = new Map(originals.map((item, index) => [`vocab-${offset + index}`, item]));
  const usedImageIds = new Set<string>();
  const result: ParsedVocabulary[] = [];

  for (const refined of refinements) {
    const sourceIds = Array.isArray(refined.sourceIds)
      ? refined.sourceIds.filter((id): id is string => typeof id === "string" && originalById.has(id))
      : [];
    const sources = sourceIds.map((id) => originalById.get(id)!).filter(Boolean);
    const sourcePage = Number.isInteger(refined.sourcePage) && Number(refined.sourcePage) > 0
      ? Number(refined.sourcePage)
      : sources[0]?.source.page;
    if (!sourcePage) continue;

    const chineseRaw = cleanString(refined.chinese, 512);
    if (!chineseRaw || !CHINESE_CHARACTER.test(chineseRaw)) continue;
    const fallbackType = sources[0]?.contentType ?? "WORD";
    const contentType = asLearningItemType(refined.contentType, fallbackType);
    const chinese = contentType === "GRAMMAR"
      ? chineseRaw
      : chineseRaw.replace(/\s+/gu, "");
    const images = sources
      .flatMap((source) => source.images)
      .filter((image) => {
        if (usedImageIds.has(image.id)) return false;
        usedImageIds.add(image.id);
        return true;
      });
    const confidence = sources.length > 0
      ? Math.min(...sources.map((source) => source.confidence))
      : 0.7;

    result.push({
      chinese,
      pinyin: cleanString(refined.pinyin, 1000) ?? sources[0]?.pinyin ?? null,
      meaning: cleanString(refined.meaning, 2000) ?? sources[0]?.meaning ?? null,
      contentType,
      images,
      source: {
        page: sourcePage,
        lines: cleanNumberArray(refined.sourceLines).length > 0
          ? cleanNumberArray(refined.sourceLines)
          : [...new Set(sources.flatMap((source) => source.source.lines ?? []))],
      },
      confidence,
    });
  }

  if (result.length === 0 && refinements.length > 0) throw new VocabularyRefinementError("OpenAI không trả về learning item hợp lệ");
  return result;
}

async function refineChunk(
  items: ParsedVocabulary[],
  offset: number,
  sourcePages: Array<{ page: number; text: string }>,
  options: Required<Pick<OpenAIRefinerOptions, "apiKey" | "model" | "fetcher" | "timeoutMs">>,
): Promise<ParsedVocabulary[]> {
  // Deliberately construct a text-only payload. In particular, never serialize images/data URLs.
  const payload: RefinementItem[] = items.map((item, index) => ({
    id: `vocab-${offset + index}`,
    chinese: item.chinese,
    pinyin: item.pinyin,
    meaning: item.meaning,
    contentType: item.contentType,
    page: item.source.page,
    lines: item.source.lines ?? [],
  }));

  let response: Response;
  try {
    response = await options.fetcher(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        input: buildMessages(payload, sourcePages),
        text: { format: LEARNING_ITEMS_FORMAT },
        reasoning: { effort: "low" },
        max_output_tokens: 8192,
        store: false,
      }),
      signal: AbortSignal.timeout(options.timeoutMs),
    });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError"
      ? "OpenAI phản hồi quá thời gian"
      : "Không thể kết nối OpenAI";
    throw new VocabularyRefinementError(reason);
  }

  if (!response.ok) {
    throw new VocabularyRefinementError(`OpenAI trả lỗi HTTP ${response.status}`);
  }

  let data: OpenAIResponse;
  try {
    data = await response.json() as OpenAIResponse;
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw new VocabularyRefinementError("OpenAI phản hồi quá thời gian");
    }
    throw new VocabularyRefinementError("OpenAI trả về dữ liệu không hợp lệ");
  }

  if (data.status === "incomplete") {
    throw new VocabularyRefinementError("Kết quả OpenAI chưa hoàn tất hoặc bị cắt ngắn");
  }
  if (data.status !== "completed") throw new VocabularyRefinementError("OpenAI chưa hoàn tất tinh chỉnh từ vựng");
  const blocks = data.output?.filter((item) => item.type === "message").flatMap((item) => item.content ?? []) ?? [];
  if (blocks.some((item) => item.type === "refusal")) throw new VocabularyRefinementError("OpenAI từ chối xử lý nội dung PDF");
  const content = blocks.filter((item) => item.type === "output_text").map((item) => item.text ?? "").join("").trim();
  if (!content) throw new VocabularyRefinementError("OpenAI không trả về nội dung");

  try {
    const parsed = JSON.parse(content) as { learningItems?: unknown };
    if (!Array.isArray(parsed.learningItems)) throw new Error("missing learningItems");
    return applyRefinements(items, parsed.learningItems as VocabularyRefinement[], offset);
  } catch {
    throw new VocabularyRefinementError("Không đọc được kết quả tinh chỉnh từ OpenAI");
  }
}

function buildPageAwareChunks(vocabularies: ParsedVocabulary[]): Array<{ items: ParsedVocabulary[]; offset: number }> {
  const chunks: Array<{ items: ParsedVocabulary[]; offset: number }> = [];
  let offset = 0;

  while (offset < vocabularies.length) {
    const start = offset;
    const firstPage = vocabularies[offset].source.page;
    while (offset < vocabularies.length && vocabularies[offset].source.page === firstPage) offset += 1;
    const pageItems = vocabularies.slice(start, offset);

    if (pageItems.length > MAX_ITEMS_PER_REQUEST) {
      for (let index = 0; index < pageItems.length; index += MAX_ITEMS_PER_REQUEST) {
        chunks.push({ items: pageItems.slice(index, index + MAX_ITEMS_PER_REQUEST), offset: start + index });
      }
      continue;
    }

    // Isolate pages so OCR noise cannot cause the model to merge unrelated slides.
    chunks.push({ items: [...pageItems], offset: start });
  }
  return chunks;
}

export async function refineVocabularyWithOpenAI(
  vocabularies: ParsedVocabulary[],
  options: OpenAIRefinerOptions = {},
): Promise<ParsedVocabulary[]> {
  if (vocabularies.length === 0) return [];

  const apiKey = options.apiKey ?? (process.env.OPENAI_KEY?.trim() || process.env.OPENAI_API_KEY?.trim());
  if (!apiKey) {
    throw new VocabularyRefinementError("Chưa cấu hình OPENAI_KEY để tinh chỉnh từ vựng");
  }

  const resolvedOptions = {
    apiKey,
    model: options.model
      ?? (process.env.OPENAI_VOCABULARY_MODEL?.trim() || "gpt-6-luna"),
    fetcher: options.fetcher ?? fetch,
    timeoutMs: options.timeoutMs ?? 150_000,
  };
  const refined: ParsedVocabulary[] = [];
  const chunks = buildPageAwareChunks(vocabularies);
  const total = chunks.length;

  for (const [chunkIndex, chunk] of chunks.entries()) {
    const chunkPages = new Set(chunk.items.map((item) => item.source.page));
    const sourcePages = (options.sourcePages ?? []).filter((page) => chunkPages.has(page.page));
    const result = await refineChunk(chunk.items, chunk.offset, sourcePages, resolvedOptions);
    if (result.length === 0) await options.onSkippedPages?.([...chunkPages]);
    refined.push(...result);
    await options.onProgress?.({
      completed: chunkIndex + 1,
      total,
    });
  }
  if (refined.length === 0) {
    throw new VocabularyRefinementError("Không đọc được kết quả tinh chỉnh từ OpenAI: không có nội dung học hợp lệ. Vui lòng kiểm tra chất lượng PDF.");
  }
  return refined;
}
