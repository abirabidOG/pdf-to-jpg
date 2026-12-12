import JSZip from "jszip";

export type DpiPreset = 150 | 300;

export interface RenderedPdfPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
  blob: Blob;
  sizeBytes: number;
}

export const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${["B", "KB", "MB", "GB"][i]}`;
}

export function validatePdfFile(file: File): { valid: boolean; error?: string } {
  const lower = file.name.toLowerCase();
  const isPdfExt = lower.endsWith(".pdf");
  const isPdfMime = file.type.toLowerCase() === "application/pdf";

  if (!isPdfExt && !isPdfMime) {
    return {
      valid: false,
      error: `Unsupported file type "${file.name}". Please upload a PDF file only (up to 25 MB).`,
    };
  }
  if (file.size > MAX_PDF_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" is ${formatBytes(file.size)}, which exceeds the 25 MB limit.`,
    };
  }
  if (file.size === 0) {
    return {
      valid: false,
      error: `"${file.name}" appears to be an empty file.`,
    };
  }
  return { valid: true };
}

let cachedPdfJs: typeof import("pdfjs-dist") | null = null;

/**
 * Loads pdfjs-dist and self-hosted Vite-bundled worker strictly in the browser
 * so SSR prerendering never evaluates DOMMatrix/Worker globals.
 */
async function loadPdfJsClient(): Promise<typeof import("pdfjs-dist")> {
  if (cachedPdfJs) return cachedPdfJs;
  const [pdfjs, workerUrlMod] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
  cachedPdfJs = pdfjs;
  return pdfjs;
}

export async function loadPdfDocument(fileBytes: Uint8Array): Promise<{
  numPages: number;
  pdfDoc: import("pdfjs-dist").PDFDocumentProxy;
}> {
  const pdfjs = await loadPdfJsClient();
  // Pass a slice copy so pdf.js worker transfer does not detach our retained buffer
  const loadingTask = pdfjs.getDocument({ data: fileBytes.slice() });

  try {
    const pdfDoc = await loadingTask.promise;
    return { numPages: pdfDoc.numPages, pdfDoc };
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name || "";
    const msg = (err as { message?: string })?.message || "";
    if (name === "PasswordException" || /password/i.test(msg)) {
      throw new Error(
        "This PDF is password protected. Please remove the password first — this tool never prompts for or sends passwords."
      );
    }
    throw new Error(
      "Could not read this PDF file. Please check that the document is valid and unencrypted."
    );
  }
}

export async function renderAllPdfPages(params: {
  pdfDoc: import("pdfjs-dist").PDFDocumentProxy;
  dpi: DpiPreset;
  quality: number; // 60..100
  isCancelled: () => boolean;
  onProgress: (completedCount: number, totalCount: number, page: RenderedPdfPage) => void;
}): Promise<RenderedPdfPage[]> {
  const { pdfDoc, dpi, quality, isCancelled, onProgress } = params;
  const totalPages = pdfDoc.numPages;
  const scale = dpi / 72; // PDF base coordinate unit is 72 DPI
  const jpegQuality = Math.min(1, Math.max(0.6, quality / 100));

  const results: RenderedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (isCancelled()) return results;

    const page = await pdfDoc.getPage(pageNum);
    if (isCancelled()) {
      page.cleanup();
      return results;
    }

    const viewport = page.getViewport({ scale });
    const width = Math.max(1, Math.round(viewport.width));
    const height = Math.max(1, Math.round(viewport.height));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      page.cleanup();
      throw new Error("Could not initialize Canvas 2D context for PDF rendering.");
    }

    // Fill pure white before PDF render so transparent PDFs never produce black JPEG backgrounds
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    const renderTask = page.render({
      canvas,
      canvasContext: ctx,
      viewport,
    });
    await renderTask.promise;
    page.cleanup();

    if (isCancelled()) return results;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (!b) {
            reject(new Error(`Failed to encode JPG for page ${pageNum}.`));
            return;
          }
          resolve(b);
        },
        "image/jpeg",
        jpegQuality
      );
    });

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.readAsDataURL(blob);
    });

    const renderedPage: RenderedPdfPage = {
      pageNumber: pageNum,
      width,
      height,
      dataUrl,
      blob,
      sizeBytes: blob.size,
    };

    results.push(renderedPage);
    onProgress(pageNum, totalPages, renderedPage);
  }

  return results;
}

export function buildPageJpgName(originalFileName: string, pageNumber: number, totalPages: number): string {
  const base = originalFileName.replace(/\.pdf$/i, "") || "document";
  const padLen = Math.max(2, String(totalPages).length);
  const padded = String(pageNumber).padStart(padLen, "0");
  return `${base}-page-${padded}.jpg`;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadAllPagesZip(
  pages: RenderedPdfPage[],
  originalFileName: string
): Promise<string> {
  const zip = new JSZip();
  const total = pages.length;

  for (const p of pages) {
    zip.file(buildPageJpgName(originalFileName, p.pageNumber, total), p.blob);
  }

  const zipBlob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const base = originalFileName.replace(/\.pdf$/i, "") || "document";
  const zipName = `${base}-jpg-pages.zip`;
  triggerBlobDownload(zipBlob, zipName);
  return zipName;
}

export async function releasePdfDocument(
  doc: import("pdfjs-dist").PDFDocumentProxy | null
): Promise<void> {
  if (!doc) return;
  try {
    const maybeDestroy = (doc as unknown as { destroy?: () => Promise<void> }).destroy;
    if (typeof maybeDestroy === "function") {
      await maybeDestroy.call(doc);
    } else if (typeof doc.cleanup === "function") {
      await doc.cleanup();
    }
  } catch {
    // Ignore cleanup errors on already-disposed documents
  }
}
