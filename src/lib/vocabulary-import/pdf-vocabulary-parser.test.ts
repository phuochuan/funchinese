import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { parsePdfVocabulary, parseVocabularyPage } from "./pdf-vocabulary-parser";
import { refineVocabularyWithOpenAI } from "./openai-refiner";
import { PdfVocabularyParserError } from "./errors";
import { extractPdfImages, resolvePdfImage } from "./pdf-images";
import { validatePdfUpload, validatePdfBuffer } from "./validation";
import { recoverPdfTextWithOcr, MAX_OCR_PAGES } from "./pdf-ocr";

// Reusing one image across pages promotes it to PDF.js's asynchronous commonObjs.
// pdf-parse 2.4.5 incorrectly waits in page.objs when commonObjs.has is still false.
function sharedImagePdf(): Buffer {
  const objects: Buffer[] = [];
  const object = (content: string | Buffer) => objects.push(Buffer.isBuffer(content) ? content : Buffer.from(content));
  const stream = (dictionary: string, bytes: Buffer) => Buffer.concat([
    Buffer.from(`<< ${dictionary} /Length ${bytes.length} >>\nstream\n`), bytes, Buffer.from("\nendstream"),
  ]);
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Count 3 /Kids [3 0 R 4 0 R 5 0 R] >>");
  for (let page = 0; page < 3; page++) {
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /XObject << /Shared 9 0 R /Unique 10 0 R >> >> /Contents ${6 + page} 0 R >>`);
  }
  for (let page = 0; page < 3; page++) {
    object(stream("", Buffer.from(`q 128 0 0 128 0 0 cm /Shared Do Q\n${page === 2 ? "q 128 0 0 128 150 0 cm /Unique Do Q" : ""}`)));
  }
  for (const color of [80, 190]) {
    object(stream("/Type /XObject /Subtype /Image /Width 128 /Height 128 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode", deflateSync(Buffer.alloc(128 * 128 * 3, color))));
  }
  const parts: Buffer[] = [Buffer.from("%PDF-1.7\n")];
  const offsets = [0];
  for (const [index, bytes] of objects.entries()) {
    offsets.push(parts.reduce((sum, part) => sum + part.length, 0));
    parts.push(Buffer.from(`${index + 1} 0 obj\n`), bytes, Buffer.from("\nendobj\n"));
  }
  const xref = parts.reduce((sum, part) => sum + part.length, 0);
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  return Buffer.concat(parts);
}

async function run() {
  for (const type of ["application/pdf", "", "application/octet-stream"]) {
    const file = new File(["%PDF-1.7\n"], "lesson.PDF", { type });
    validatePdfUpload(file);
    validatePdfBuffer(Buffer.from(await file.arrayBuffer()));
  }
  assert.throws(() => validatePdfUpload(new File(["text"], "lesson.pdf", { type: "text/plain" })), /MIME/);
  assert.throws(() => validatePdfUpload(new File([], "lesson.pdf")), /rỗng/);
  assert.throws(() => validatePdfUpload(new File(["%PDF-"], "lesson.txt")), /PDF/);
  assert.throws(() => validatePdfBuffer(Buffer.from("not a PDF")), /PDF/);
  const sharedPdf = sharedImagePdf();
  const extracted = await extractPdfImages(sharedPdf);
  assert.deepEqual(extracted.pages.map(page => page.images.length), [1, 1, 2]);
  for (const page of extracted.pages) for (const image of page.images) {
    assert.equal(Buffer.from(image.data).subarray(1, 4).toString(), "PNG");
  }
  const parsedShared = await parsePdfVocabulary(sharedPdf, { ocr: false });
  assert.equal(parsedShared.totalPages, 3);
  assert.equal(parsedShared.errors.length, 3);
  const ocrProgress: number[] = [];
  const ocrShared = await parsePdfVocabulary(sharedPdf, {
    recognizeImage: async (image) => {
      assert.equal(image.subarray(1, 4).toString(), "PNG");
      return "你好\nnǐ hǎo\nXin chào";
    },
    onProgress: ({ completed }) => { ocrProgress.push(completed); },
  });
  assert.equal(ocrShared.vocabularies.length, 3);
  assert.equal(ocrShared.errors.length, 0);
  assert.deepEqual(ocrShared.vocabularies.map((item) => item.source.page), [1, 2, 3]);
  assert.deepEqual(ocrProgress, [0, 1, 2, 3]);
  const renderedPages: number[] = [];
  const recovered = await recoverPdfTextWithOcr([
    { page: 1, text: "原文" }, { page: 2, text: "" }, { page: 3, text: "English text" },
  ], async (page) => {
    renderedPages.push(page);
    return Buffer.from(String(page));
  }, { recognizeImage: async (image) => image.toString() === "2" ? "终于\ncuối cùng" : "" });
  assert.deepEqual(renderedPages, [2, 3]);
  assert.deepEqual(recovered.map((page) => page.text), ["原文", "终于\ncuối cùng", "English text"]);
  await recoverPdfTextWithOcr([{ page: 1, text: "你好" }], async () => {
    throw new Error("Text PDFs must not be rendered or require Tesseract");
  });
  await assert.rejects(recoverPdfTextWithOcr([{ page: 1, text: "" }], async () => Buffer.alloc(0), {
    recognizeImage: async () => { throw new Error("OCR unavailable"); },
  }), /OCR unavailable/);
  await assert.rejects(recoverPdfTextWithOcr(
    Array.from({ length: MAX_OCR_PAGES + 1 }, (_, index) => ({ page: index + 1, text: "" })),
    async () => { throw new Error("Oversized scans must fail before rendering"); },
  ), /chia nhỏ/);

  const missingStore = { get: () => undefined };
  await assert.rejects(
    resolvePdfImage({ objs: missingStore, commonObjs: missingStore } as unknown as Parameters<typeof resolvePdfImage>[0], "g_missing", 10),
    /Quá thời gian đọc ảnh/,
  );
  const simple = parseVocabularyPage("wǒ\n我\nTôi", 1);
  assert.deepEqual(
    simple.vocabularies.map(({ chinese, pinyin, meaning }) => ({ chinese, pinyin, meaning })),
    [{ chinese: "我", pinyin: "wǒ", meaning: "Tôi" }],
  );

  const apology = parseVocabularyPage("duì bu qǐ\n对不起\nXin lỗi", 2);
  assert.deepEqual(
    apology.vocabularies.map(({ chinese, pinyin, meaning }) => ({ chinese, pinyin, meaning })),
    [{ chinese: "对不起", pinyin: "duì bu qǐ", meaning: "Xin lỗi" }],
  );

  const multiple = parseVocabularyPage(
    "hǎo\n好\nTốt\n\nhěn hǎo\n很好\n\nbù hǎo\n不好",
    3,
  );
  assert.deepEqual(
    multiple.vocabularies.map(({ chinese, pinyin, meaning }) => ({ chinese, pinyin, meaning })),
    [
      { chinese: "好", pinyin: "hǎo", meaning: "Tốt" },
      { chinese: "很好", pinyin: "hěn hǎo", meaning: null },
      { chinese: "不好", pinyin: "bù hǎo", meaning: null },
    ],
  );

  const longSentence = parseVocabularyPage(
    "wǒ měi tiān dōu hé tóng xué yì qǐ xué xí hàn yǔ\n我每天都和同学一起学习汉语。\nTôi học tiếng Trung cùng bạn học mỗi ngày.",
    4,
  );
  assert.equal(longSentence.vocabularies[0]?.contentType, "SENTENCE");
  assert.equal(longSentence.vocabularies[0]?.pinyin, "wǒ měi tiān dōu hé tóng xué yì qǐ xué xí hàn yǔ");

  const grammar = parseVocabularyPage("yì biān… yì biān…\n一边……一边……\nVừa… vừa…", 5);
  assert.equal(grammar.vocabularies[0]?.contentType, "GRAMMAR");

  const imageOnly = parseVocabularyPage("", 4, [{
    id: "image",
    dataUrl: "data:image/png;base64,AA==",
    width: 100,
    height: 100,
    x: null,
    y: null,
    page: 4,
  }]);
  assert.equal(imageOnly.vocabularies.length, 0);
  assert.match(imageOnly.error?.reason ?? "", /độ rõ nét/iu);

  await assert.rejects(
    () => parsePdfVocabulary(Buffer.from("%PDF-1.7\ninvalid")),
    (error: unknown) => error instanceof PdfVocabularyParserError,
  );

  const original = {
    chinese: "你妤",
    pinyin: "ni hao",
    meaning: "chao",
    contentType: "WORD" as const,
    images: [{
      id: "original-image",
      dataUrl: "data:image/png;base64,AA==",
      width: 100,
      height: 100,
      x: null,
      y: null,
      page: 5,
    }],
    source: { page: 5 },
    confidence: 0.7,
  };
  let sentBody = "";
  let completedBatches = 0;
  const fetcher = (async (_input: string | URL | Request, init?: RequestInit) => {
    sentBody = String(init?.body ?? "");
    return new Response(JSON.stringify({
      status: "completed",
      output: [{
        type: "message",
        content: [{
          type: "output_text",
          text: JSON.stringify({
            learningItems: [{
              sourceIds: ["vocab-0"],
              sourcePage: 5,
              sourceLines: [1],
              contentType: "PHRASE",
              chinese: "你好",
              pinyin: "nǐ hǎo",
              meaning: "xin chào",
            }],
          }),
        }],
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  const [refined] = await refineVocabularyWithOpenAI([original], {
    apiKey: "test-key",
    fetcher,
    onProgress: ({ completed }) => { completedBatches = completed; },
  });
  assert.equal(refined.chinese, "你好");
  assert.equal(refined.pinyin, "nǐ hǎo");
  assert.equal(refined.meaning, "xin chào");
  assert.equal(refined.contentType, "PHRASE");
  assert.deepEqual(refined.images, original.images);
  assert.deepEqual(refined.source, { page: 5, lines: [1] });
  assert.doesNotMatch(sentBody, /data:image|original-image|"images"/u);
  const sentRequest = JSON.parse(sentBody) as {
    model: string;
    input: Array<{ role: string; content: string }>;
    reasoning: { effort: string };
    text: { format: { type: string; strict: boolean } };
    store: boolean;
  };
  const userMessage = sentRequest.input.find((message) => message.role === "user")?.content ?? "";
  assert.match(userMessage, /"id":"vocab-0"/u);
  assert.equal(sentRequest.model, "gpt-6-luna");
  assert.equal(sentRequest.reasoning.effort, "low");
  assert.equal(sentRequest.text.format.type, "json_schema");
  assert.equal(sentRequest.text.format.strict, true);
  assert.equal(sentRequest.store, false);
  assert.equal(completedBatches, 1);

  const mergeFetcher = (async () => new Response(JSON.stringify({
    status: "completed",
    output: [{
      type: "message",
      content: [{
        type: "output_text",
        text: JSON.stringify({
          learningItems: [{
            sourceIds: ["vocab-0", "vocab-1"],
            sourcePage: 6,
            sourceLines: [1, 2],
            contentType: "SENTENCE",
            chinese: "我每天学习汉语。",
            pinyin: "wǒ měi tiān xué xí hàn yǔ",
            meaning: "Tôi học tiếng Trung mỗi ngày.",
          }],
        }),
      }],
    }],
  }), { status: 200, headers: { "Content-Type": "application/json" } })) as typeof fetch;
  const splitSentence = parseVocabularyPage("我每天学习\n汉语。", 6).vocabularies;
  const merged = await refineVocabularyWithOpenAI(splitSentence, {
    apiKey: "test-key",
    model: "test-model",
    fetcher: mergeFetcher,
    sourcePages: [{ page: 6, text: "我每天学习\n汉语。" }],
  });
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.chinese, "我每天学习汉语。");
  assert.equal(merged[0]?.contentType, "SENTENCE");

  let batch = 0;
  const skippedPages: number[] = [];
  const partial = await refineVocabularyWithOpenAI(
    Array.from({ length: 31 }, (_, index) => ({ ...original, source: { page: index < 30 ? 1 : 2 } })),
    {
      apiKey: "test-key",
      onSkippedPages: (pages) => { skippedPages.push(...pages); },
      fetcher: (async () => {
        batch++;
        return new Response(JSON.stringify({ status: "completed", output: [{ type: "message", content: [{
          type: "output_text", text: JSON.stringify({ learningItems: batch === 1 ? [{
            sourceIds: ["vocab-0"], sourcePage: 1, sourceLines: [1], contentType: "WORD",
            chinese: "你好", pinyin: "nǐ hǎo", meaning: "xin chào",
          }] : [] }),
        }] }] }));
      }) as typeof fetch,
    },
  );
  assert.equal(partial.length, 1);
  assert.deepEqual(skippedPages, [2]);

  for (const [payload, message] of [
    [{ status: "incomplete" }, /chưa hoàn tất|cắt ngắn/],
    [{ status: "completed", output: [{ type: "message", content: [{ type: "refusal" }] }] }, /từ chối/],
    [{ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: '{"learningItems":[]}' }] }] }, /Không đọc được kết quả/],
  ] as const) {
    await assert.rejects(refineVocabularyWithOpenAI([original], {
      apiKey: "test-key",
      fetcher: (async () => new Response(JSON.stringify(payload), { status: 200 })) as typeof fetch,
    }), message);
  }
  await assert.rejects(refineVocabularyWithOpenAI([original], {
    apiKey: "test-key",
    fetcher: (async () => new Response('{}', { status: 429 })) as typeof fetch,
  }), /HTTP 429/);

  console.log("Vocabulary PDF parser tests passed");
}

void run();
