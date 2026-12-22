import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";

export type DetectedFileKind = "pdf" | "docx" | "image" | "unknown";

export async function detectFileKind(file: File): Promise<DetectedFileKind> {
  const lower = (file.name || "").toLowerCase();
  const mime = (file.type || "").toLowerCase();

  if (lower.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (
    lower.endsWith(".docx") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (
    mime.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|bmp|gif|avif|heic)$/i.test(lower)
  ) {
    return "image";
  }

  try {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (
      head.length >= 4 &&
      head[0] === 0x25 &&
      head[1] === 0x50 &&
      head[2] === 0x44 &&
      head[3] === 0x46
    ) {
      return "pdf";
    }
    if (
      head.length >= 4 &&
      head[0] === 0x50 &&
      head[1] === 0x4b &&
      (head[2] === 0x03 || head[2] === 0x05 || head[2] === 0x07)
    ) {
      return "docx";
    }
    if (
      (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) ||
      (head.length >= 4 &&
        head[0] === 0x89 &&
        head[1] === 0x50 &&
        head[2] === 0x4e &&
        head[3] === 0x47) ||
      (head.length >= 12 &&
        head[0] === 0x52 &&
        head[1] === 0x49 &&
        head[2] === 0x46 &&
        head[3] === 0x46 &&
        head[8] === 0x57 &&
        head[9] === 0x45 &&
        head[10] === 0x42 &&
        head[11] === 0x50)
    ) {
      return "image";
    }
  } catch {}

  return "unknown";
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

let legacyWorkerLoaded = false;

function ensureMobilePdfPolyfills(): void {
  if (typeof URL !== "undefined" && typeof (URL as unknown as { parse?: unknown }).parse !== "function") {
    (URL as unknown as { parse: (u: string | URL, base?: string | URL) => URL | null }).parse = (
      u: string | URL,
      base?: string | URL
    ) => {
      try {
        return base !== undefined ? new URL(String(u), base) : new URL(String(u));
      } catch {
        return null;
      }
    };
  }

  if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== "function") {
    (Promise as unknown as { withResolvers: <T>() => { promise: Promise<T>; resolve: (v: T | PromiseLike<T>) => void; reject: (r?: unknown) => void } }).withResolvers = <T>() => {
      let resolve!: (v: T | PromiseLike<T>) => void;
      let reject!: (r?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }

  const mapProto = Map.prototype as Map<unknown, unknown> & {
    getOrInsertComputed?: <K, V>(this: Map<K, V>, key: K, fn: (k: K) => V) => V;
  };
  if (typeof mapProto.getOrInsertComputed !== "function") {
    mapProto.getOrInsertComputed = function <K, V>(this: Map<K, V>, key: K, fn: (k: K) => V): V {
      if (this.has(key)) return this.get(key) as V;
      const val = fn(key);
      this.set(key, val);
      return val;
    };
  }
}

async function ensureInlineLegacyWorker(): Promise<void> {
  if (legacyWorkerLoaded) return;
  const workerMod = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs");
  (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
  legacyWorkerLoaded = true;
}

export async function openPdfDocument(bytes: Uint8Array): Promise<{
  pdf: PDFDocumentProxy;
  OPS: Record<string, number>;
}> {
  ensureMobilePdfPolyfills();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.min.mjs");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const isMobileUa =
    typeof navigator !== "undefined" &&
    /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "");

  if (isMobileUa) {
    await ensureInlineLegacyWorker();
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
    const task = pdfjs.getDocument({
      data: bytes.slice(),
      useWorkerFetch: false,
    });
    const pdf = await withTimeout(task.promise, 15000, "PDF engine timed out on mobile.");
    return {
      pdf: pdf as unknown as PDFDocumentProxy,
      OPS: pdfjs.OPS as unknown as Record<string, number>,
    };
  }

  pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
  const primaryTask = pdfjs.getDocument({
    data: bytes.slice(),
    useWorkerFetch: false,
  });

  try {
    const pdf = await withTimeout(primaryTask.promise, 6000, "PDF worker timeout");
    return {
      pdf: pdf as unknown as PDFDocumentProxy,
      OPS: pdfjs.OPS as unknown as Record<string, number>,
    };
  } catch {
    try {
      void primaryTask.destroy();
    } catch {}
    await ensureInlineLegacyWorker();
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
    const fallbackTask = pdfjs.getDocument({
      data: bytes.slice(),
      useWorkerFetch: false,
    });
    const pdf = await withTimeout(fallbackTask.promise, 15000, "Could not parse PDF file.");
    return {
      pdf: pdf as unknown as PDFDocumentProxy,
      OPS: pdfjs.OPS as unknown as Record<string, number>,
    };
  }
}
