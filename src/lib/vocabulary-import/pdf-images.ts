import type { EmbeddedImage } from "pdf-parse";
import type { PDFPageProxy } from "pdfjs-dist/types/src/display/api";

interface ImagePixels {
  width: number;
  height: number;
  kind: number;
  data: Uint8Array | Uint8ClampedArray;
}

interface ImageCanvasFactory {
  create(width: number, height: number): {
    canvas: { toBuffer(type: "image/png"): Buffer };
    context: {
      createImageData(width: number, height: number): { data: Uint8ClampedArray };
      putImageData(image: unknown, x: number, y: number): void;
    };
  };
  destroy(canvas: unknown): void;
}

export function withPdfTimeout<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    operation,
    new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}

/** Shared image IDs belong to commonObjs even before their data has arrived. */
export function resolvePdfImage(page: Pick<PDFPageProxy, "objs" | "commonObjs">, name: string, timeoutMs = 5_000) {
  const objects = name.startsWith("g_") ? page.commonObjs : page.objs;
  return withPdfTimeout(
    new Promise<ImagePixels>((resolve, reject) => {
      objects.get(name, (image: ImagePixels | null) => {
        if (image?.data) resolve(image);
        else reject(new Error("Không đọc được ảnh nhúng trong PDF"));
      });
    }),
    timeoutMs,
    "Quá thời gian đọc ảnh nhúng trong PDF",
  );
}

/** Avoid pdf-parse 2.4.5's has(name) race when choosing the shared image store. */
export async function extractPdfImages(buffer: Buffer) {
  const { getDocument, GlobalWorkerOptions, OPS, ImageKind } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { resolve } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  GlobalWorkerOptions.workerSrc = pathToFileURL(resolve(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")).href;
  const task = getDocument({ data: new Uint8Array(buffer), verbosity: 0, maxImageSize: 16_000_000 });
  try {
    return await withPdfTimeout((async () => {
      const doc = await task.promise;
      const factory = doc.canvasFactory as ImageCanvasFactory;
      const pages: Array<{ pageNumber: number; images: EmbeddedImage[] }> = [];
      let totalBytes = 0;
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
        const page = await doc.getPage(pageNumber);
        const operators = await page.getOperatorList();
        const images: EmbeddedImage[] = [];
        const seen = new Set<string>();
        for (let index = 0; index < operators.fnArray.length; index++) {
          const op = operators.fnArray[index];
          if (op !== OPS.paintImageXObject && op !== OPS.paintInlineImageXObject) continue;
          const reference: string | ImagePixels = operators.argsArray[index][0];
          const name = typeof reference === "string" ? reference : `inline-${index}`;
          if (seen.has(name)) continue;
          seen.add(name);
          const image = typeof reference === "string" ? await resolvePdfImage(page, reference) : reference;
          const { width, height, kind, data } = image;
          if (width <= 100 || height <= 100 || width * height > 16_000_000 || !data) continue;
          const surface = factory.create(width, height);
          try {
            const rgba = surface.context.createImageData(width, height);
            if (kind === ImageKind.RGBA_32BPP) rgba.data.set(data);
            else if (kind === ImageKind.RGB_24BPP || kind === ImageKind.GRAYSCALE_1BPP) {
              for (let pixel = 0; pixel < width * height; pixel++) {
                const offset = pixel * 4;
                if (kind === ImageKind.RGB_24BPP) {
                  rgba.data[offset] = data[pixel * 3];
                  rgba.data[offset + 1] = data[pixel * 3 + 1];
                  rgba.data[offset + 2] = data[pixel * 3 + 2];
                } else {
                  const row = Math.floor(pixel / width);
                  const column = pixel % width;
                  const gray = data[row * Math.ceil(width / 8) + (column >> 3)] & (128 >> (column % 8)) ? 255 : 0;
                  rgba.data[offset] = rgba.data[offset + 1] = rgba.data[offset + 2] = gray;
                }
                rgba.data[offset + 3] = 255;
              }
            } else throw new Error("Định dạng ảnh PDF chưa được hỗ trợ");
            surface.context.putImageData(rgba, 0, 0);
            const png = surface.canvas.toBuffer("image/png");
            if (png.length > 3 * 1024 * 1024 || totalBytes + png.length > 12 * 1024 * 1024) continue;
            images.push({ name, width, height, kind, data: new Uint8Array(png), dataUrl: "" });
            totalBytes += png.length;
          } finally {
            factory.destroy(surface);
          }
        }
        pages.push({ pageNumber, images });
        page.cleanup();
      }
      return { pages };
    })(), 45_000, "Quá thời gian trích ảnh PDF. Hãy thử chia file thành các phần nhỏ hơn.");
  } finally {
    await withPdfTimeout(task.destroy(), 5_000, "Không thể đóng bộ đọc PDF").catch(() => undefined);
  }
}
