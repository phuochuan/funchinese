import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const CHINESE_CHARACTER = /[\u3400-\u4DBF\u4E00-\u9FFF]/u;
export const MAX_OCR_PAGES = 100;

/** Runs locally: scanned pages and credentials are never sent to an OCR service. */
export async function recognizeVocabularyImage(image: Buffer): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "funchinese-vocabulary-ocr-"));
  try {
    const path = join(directory, "page.png");
    await writeFile(path, image, { mode: 0o600 });
    const deadline = Date.now() + 45_000;
    let text = "";
    // Sparse-text mode recovers slide layouts that automatic segmentation misses.
    for (const mode of ["3", "11"]) {
      const { stdout, stderr } = await run("tesseract", [
        path, "stdout", "-l", "chi_sim+vie+eng", "--psm", mode, "--dpi", "200",
      ], {
        timeout: Math.max(1, deadline - Date.now()),
        killSignal: "SIGKILL",
        maxBuffer: 2 * 1024 * 1024,
        env: { ...process.env, OMP_THREAD_LIMIT: "1" },
      });
      // Tesseract can exit successfully after loading only a subset of languages.
      if (/Failed loading language|Error opening data file/u.test(stderr)) {
        throw Object.assign(new Error("Missing OCR language"), { code: "OCR_LANGUAGE_MISSING" });
      }
      text = stdout.trim();
      if (CHINESE_CHARACTER.test(text)) return text;
    }
    return text;
  } catch (error) {
    const failure = error as { code?: string; killed?: boolean; stderr?: string };
    if (failure.code === "ENOENT" || failure.code === "OCR_LANGUAGE_MISSING" || /Failed loading language|Error opening data file/u.test(failure.stderr ?? "")) {
      throw new Error("OCR chưa sẵn sàng. Máy chủ cần Tesseract và bộ ngôn ngữ chi_sim, vie, eng.");
    }
    if (failure.killed) throw new Error("OCR quá thời gian đọc một trang. Hãy thử chia nhỏ PDF.");
    throw new Error("Không thể nhận dạng chữ trong ảnh PDF. Vui lòng thử file rõ nét hơn.");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

interface PdfTextPage { page: number; text: string }
export interface PdfOcrOptions {
  recognizeImage?: (image: Buffer) => Promise<string>;
  onProgress?: (progress: { completed: number; total: number }) => void | Promise<void>;
}

export async function recoverPdfTextWithOcr(
  pages: PdfTextPage[],
  renderPage: (page: number) => Promise<Buffer>,
  options: PdfOcrOptions = {},
): Promise<PdfTextPage[]> {
  const missing = pages.filter((page) => !CHINESE_CHARACTER.test(page.text));
  if (missing.length > MAX_OCR_PAGES) {
    throw new Error(`PDF cần OCR quá nhiều trang. Mỗi lần tối đa ${MAX_OCR_PAGES} trang ảnh; hãy chia nhỏ file.`);
  }
  if (missing.length === 0) return pages;
  const recognize = options.recognizeImage ?? recognizeVocabularyImage;
  const recovered = new Map<number, string>();
  await options.onProgress?.({ completed: 0, total: missing.length });
  const deadline = Date.now() + 10 * 60_000;
  // Keep only one rendered page and one OCR process in memory at a time.
  for (const [index, page] of missing.entries()) {
    if (Date.now() > deadline) throw new Error("OCR quá thời gian xử lý PDF. Hãy chia file thành các phần nhỏ hơn.");
    const text = await recognize(await renderPage(page.page));
    // Preserve any selectable text when OCR cannot recover Chinese on this page.
    if (CHINESE_CHARACTER.test(text)) recovered.set(page.page, text);
    await options.onProgress?.({ completed: index + 1, total: missing.length });
  }
  return pages.map((page) => ({ ...page, text: recovered.get(page.page) ?? page.text }));
}
