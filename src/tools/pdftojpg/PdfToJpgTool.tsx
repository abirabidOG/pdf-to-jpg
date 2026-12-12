import { useState, useRef, useEffect, useCallback, type DragEvent, type ChangeEvent } from "react";
import {
  Upload,
  Sparkles,
  Download,
  FileArchive,
  AlertCircle,
  Trash2,
  ShieldCheck,
  Info,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
} from "lucide-react";
import {
  buildPageJpgName,
  downloadAllPagesZip,
  formatBytes,
  loadPdfDocument,
  releasePdfDocument,
  renderAllPdfPages,
  triggerBlobDownload,
  validatePdfFile,
  type DpiPreset,
  type RenderedPdfPage,
} from "./pdfRenderer";
import { createSamplePdfFile } from "./samplePdf";
import {
  trackDownloadAllPagesZip,
  trackDownloadPageJpg,
  trackPdfConverted,
} from "./analytics";

export default function PdfToJpgTool() {
  const [fileName, setFileName] = useState<string>("");
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [progressCount, setProgressCount] = useState<number>(0);

  const [dpi, setDpi] = useState<DpiPreset>(150);
  const [quality, setQuality] = useState<number>(90);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPageNum, setPreviewPageNum] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfDocRef = useRef<import("pdfjs-dist").PDFDocumentProxy | null>(null);
  const renderIdRef = useRef<number>(0);

  // Destroy pdf.js document instance on unmount
  useEffect(() => {
    return () => {
      renderIdRef.current += 1;
      void releasePdfDocument(pdfDocRef.current);
      pdfDocRef.current = null;
    };
  }, []);

  // Keyboard navigation / Escape for larger preview lightbox
  useEffect(() => {
    if (previewPageNum === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewPageNum(null);
      } else if (e.key === "ArrowLeft" && previewPageNum > 1) {
        setPreviewPageNum((p) => (p && p > 1 ? p - 1 : p));
      } else if (e.key === "ArrowRight" && previewPageNum < renderedPages.length) {
        setPreviewPageNum((p) => (p && p < renderedPages.length ? p + 1 : p));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewPageNum, renderedPages.length]);

  const executeRenderPass = useCallback(
    async (
      doc: import("pdfjs-dist").PDFDocumentProxy,
      targetDpi: DpiPreset,
      targetQuality: number,
      source: "upload" | "sample" | "settings"
    ) => {
      const currentRunId = ++renderIdRef.current;
      const isCancelled = () => renderIdRef.current !== currentRunId;

      setIsRendering(true);
      setProgressCount(0);
      setRenderedPages([]);

      try {
        const finalPages = await renderAllPdfPages({
          pdfDoc: doc,
          dpi: targetDpi,
          quality: targetQuality,
          isCancelled,
          onProgress: (completedCount, _total, page) => {
            if (isCancelled()) return;
            setProgressCount(completedCount);
            setRenderedPages((prev) => [...prev, page]);
          },
        });

        if (!isCancelled() && finalPages.length > 0) {
          trackPdfConverted({
            pageCount: finalPages.length,
            dpi: targetDpi,
            quality: targetQuality,
            source,
          });
        }
      } catch (err) {
        if (!isCancelled()) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Failed to render PDF pages into JPG images."
          );
        }
      } finally {
        if (!isCancelled()) {
          setIsRendering(false);
        }
      }
    },
    []
  );

  // Re-render cleanly when DPI or quality slider adjusts after a PDF is loaded
  const handleSettingsChange = (nextDpi: DpiPreset, nextQuality: number) => {
    setDpi(nextDpi);
    setQuality(nextQuality);
  };

  useEffect(() => {
    if (!pdfDocRef.current || totalPages === 0) return;

    const timer = setTimeout(() => {
      if (pdfDocRef.current) {
        executeRenderPass(pdfDocRef.current, dpi, quality, "settings");
      }
    }, 140);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dpi, quality]);

  const handleLoadPdfFile = async (file: File, source: "upload" | "sample") => {
    setErrorMsg(null);
    setPreviewPageNum(null);

    const validation = validatePdfFile(file);
    if (!validation.valid) {
      setErrorMsg(validation.error || "Invalid PDF file.");
      return;
    }

    // Cancel any running pass and release prior PDF doc cleanly
    renderIdRef.current += 1;
    await releasePdfDocument(pdfDocRef.current);
    pdfDocRef.current = null;

    setRenderedPages([]);
    setTotalPages(0);
    setProgressCount(0);
    setFileName(file.name);
    setFileSize(file.size);
    setIsRendering(true);

    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const { numPages, pdfDoc } = await loadPdfDocument(bytes);

      pdfDocRef.current = pdfDoc;
      setTotalPages(numPages);

      await executeRenderPass(pdfDoc, dpi, quality, source);
    } catch (err) {
      setFileName("");
      setFileSize(0);
      setTotalPages(0);
      setRenderedPages([]);
      setIsRendering(false);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not open the selected PDF file."
      );
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleLoadPdfFile(e.target.files[0], "upload");
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleLoadPdfFile(e.dataTransfer.files[0], "upload");
    }
  };

  const handleTrySamplePdf = async () => {
    setErrorMsg(null);
    try {
      const sampleFile = createSamplePdfFile();
      await handleLoadPdfFile(sampleFile, "sample");
    } catch {
      setErrorMsg("Could not generate sample PDF.");
    }
  };

  const handleClear = async () => {
    renderIdRef.current += 1;
    await releasePdfDocument(pdfDocRef.current);
    pdfDocRef.current = null;
    setFileName("");
    setFileSize(0);
    setTotalPages(0);
    setRenderedPages([]);
    setProgressCount(0);
    setIsRendering(false);
    setErrorMsg(null);
    setPreviewPageNum(null);
  };

  const handleDownloadSinglePage = (page: RenderedPdfPage) => {
    const outName = buildPageJpgName(fileName || "document.pdf", page.pageNumber, totalPages);
    triggerBlobDownload(page.blob, outName);
    trackDownloadPageJpg({ pageNumber: page.pageNumber, fileName: outName });
  };

  const handleDownloadAllZip = async () => {
    if (renderedPages.length === 0) return;
    setIsZipping(true);
    try {
      const zipName = await downloadAllPagesZip(renderedPages, fileName || "document.pdf");
      trackDownloadAllPagesZip({ pageCount: renderedPages.length, fileName: zipName });
    } catch {
      setErrorMsg("Failed to package ZIP archive. Try downloading individual pages.");
    } finally {
      setIsZipping(false);
    }
  };

  const activePreviewPage =
    previewPageNum !== null
      ? renderedPages.find((p) => p.pageNumber === previewPageNum) || null
      : null;

  return (
    <section
      aria-label="PDF to JPG Converter Workspace"
      className="w-full max-w-6xl mx-auto px-4 sm:px-6 space-y-6"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileInput}
        className="sr-only"
        aria-label="Upload PDF file up to 25 MB"
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs sm:text-sm text-red-800 font-medium max-w-4xl mx-auto"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* EMPTY DROPZONE OR LOADED WORKSPACE */}
      {!fileName ? (
        <div className="rounded-2xl border border-[#E5E1D6] bg-white p-5 sm:p-8 shadow-xs max-w-4xl mx-auto">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            aria-label="Drag and drop a PDF file here or press Enter to browse files"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-14 text-center transition-all flex flex-col items-center justify-center gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176E64] ${
              isDragging
                ? "border-[#176E64] bg-[#EBF7F5]/60"
                : "border-[#E5E1D6] bg-[#F4F2EC]/50 hover:border-[#176E64] hover:bg-[#F4F2EC]"
            }`}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF7F5] text-[#176E64] border border-[#176E64]/20">
              <Upload className="h-7 w-7" aria-hidden="true" />
            </div>

            <div className="space-y-2 max-w-md">
              <p className="text-base sm:text-lg font-bold text-[#0B0B0D]">
                Drop your PDF file here, or click to browse
              </p>
              <p className="text-xs sm:text-sm text-[#4F4E55] leading-relaxed">
                Accepts <strong className="text-[#0B0B0D]">PDF</strong> only, up to{" "}
                <strong className="text-[#0B0B0D]">25 MB</strong>. Every page converts locally in your browser.
              </p>
            </div>

            <div
              className="flex flex-wrap items-center justify-center gap-3 pt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                data-testid="browse-pdf-btn"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full bg-[#176E64] hover:bg-[#115E59] text-white px-6 py-3 text-sm font-bold shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176E64]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Browse PDF</span>
              </button>

              <button
                type="button"
                data-testid="try-sample-pdf-btn"
                onClick={handleTrySamplePdf}
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E1D6] bg-white hover:border-[#176E64] hover:text-[#176E64] text-[#0B0B0D] px-5 py-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176E64]"
              >
                <Sparkles className="h-4 w-4 text-[#176E64]" aria-hidden="true" />
                <span>Try a sample PDF</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Metadata + Settings + ZIP Toolbar */}
          <div className="rounded-2xl border border-[#E5E1D6] bg-white p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E1D6]">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#176E64] border border-[#176E64]/20">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p
                    data-testid="pdf-file-name"
                    className="text-sm sm:text-base font-bold text-[#0B0B0D] truncate"
                  >
                    {fileName}
                  </p>
                  <p
                    data-testid="pdf-file-meta"
                    className="text-xs text-[#4F4E55] mt-0.5"
                  >
                    {formatBytes(fileSize)} •{" "}
                    <strong className="text-[#0B0B0D]">
                      {totalPages} {totalPages === 1 ? "page" : "pages"}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D6] bg-[#F4F2EC] hover:border-[#176E64] px-4 py-2 text-xs font-bold text-[#0B0B0D] transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Change PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D6] bg-white hover:border-red-300 hover:text-red-700 px-4 py-2 text-xs font-bold text-[#4F4E55] transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  data-testid="download-all-pages-zip-btn"
                  onClick={handleDownloadAllZip}
                  disabled={isRendering || isZipping || renderedPages.length === 0}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#176E64] hover:bg-[#115E59] disabled:opacity-60 text-white px-5 py-2.5 text-xs sm:text-sm font-bold shadow-xs transition-colors"
                >
                  <FileArchive className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isZipping
                      ? "Packaging ZIP..."
                      : `Download all ${totalPages} ${totalPages === 1 ? "page" : "pages"} as ZIP`}
                  </span>
                </button>
              </div>
            </div>

            {/* Quality & Resolution Controls */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-6 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#4F4E55]">
                  Resolution Preset
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="dpi-150-btn"
                    aria-pressed={dpi === 150}
                    onClick={() => handleSettingsChange(150, quality)}
                    className={`rounded-2xl border p-3 text-left transition-colors ${
                      dpi === 150
                        ? "border-[#176E64] bg-[#EBF7F5] text-[#0B0B0D]"
                        : "border-[#E5E1D6] bg-white hover:border-[#176E64] text-[#4F4E55]"
                    }`}
                  >
                    <span className="block text-xs sm:text-sm font-bold text-[#0B0B0D]">
                      Screen (150 DPI)
                    </span>
                    <span className="block text-[11px] text-[#4F4E55] mt-0.5">
                      Smaller files, great for sharing
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="dpi-300-btn"
                    aria-pressed={dpi === 300}
                    onClick={() => handleSettingsChange(300, quality)}
                    className={`rounded-2xl border p-3 text-left transition-colors ${
                      dpi === 300
                        ? "border-[#176E64] bg-[#EBF7F5] text-[#0B0B0D]"
                        : "border-[#E5E1D6] bg-white hover:border-[#176E64] text-[#4F4E55]"
                    }`}
                  >
                    <span className="block text-xs sm:text-sm font-bold text-[#0B0B0D]">
                      Print (300 DPI)
                    </span>
                    <span className="block text-[11px] text-[#4F4E55] mt-0.5">
                      Sharper text and crisp charts
                    </span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-6 rounded-2xl border border-[#E5E1D6] bg-[#F4F2EC]/60 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="jpg-quality-slider"
                    className="text-sm font-bold text-[#0B0B0D]"
                  >
                    JPG Quality
                  </label>
                  <span
                    data-testid="jpg-quality-value"
                    className="rounded-full bg-[#EBF7F5] border border-[#176E64]/25 px-3 py-0.5 font-mono text-sm font-extrabold text-[#176E64]"
                  >
                    {quality}
                  </span>
                </div>

                <input
                  id="jpg-quality-slider"
                  data-testid="jpg-quality-slider"
                  type="range"
                  min={60}
                  max={100}
                  step={1}
                  value={quality}
                  onChange={(e) => handleSettingsChange(dpi, Number(e.target.value))}
                  aria-label="JPG quality slider from 60 to 100"
                  className="w-full h-2 rounded-full cursor-pointer bg-white accent-[#176E64]"
                />

                <div className="flex items-center justify-between text-[11px] text-[#4F4E55]">
                  <span>60 (Smaller)</span>
                  <span>90 (Default)</span>
                  <span>100 (Maximum)</span>
                </div>
              </div>
            </div>

            {/* Live Rendering Progress Bar */}
            {isRendering && totalPages > 0 && (
              <div
                data-testid="render-progress-bar"
                className="space-y-2 pt-2"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#0B0B0D]">
                  <span>
                    Rendering page {Math.min(progressCount + 1, totalPages)} of {totalPages} at {dpi} DPI...
                  </span>
                  <span className="font-mono text-[#176E64]">
                    {Math.round((progressCount / totalPages) * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F4F2EC] overflow-hidden">
                  <div
                    className="h-full bg-[#176E64] transition-all duration-200"
                    style={{ width: `${(progressCount / totalPages) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Page Thumbnails Grid */}
          {renderedPages.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {renderedPages.map((page) => (
                <div
                  key={`${page.pageNumber}-${dpi}-${quality}`}
                  data-testid={`pdf-page-card-${page.pageNumber}`}
                  className="rounded-2xl border border-[#E5E1D6] bg-white p-4 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#0B0B0D]">
                        Page {page.pageNumber}
                      </span>
                      <span
                        data-testid={`pdf-page-dims-${page.pageNumber}`}
                        className="font-mono text-[#4F4E55]"
                      >
                        {page.width} × {page.height} px • {formatBytes(page.sizeBytes)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewPageNum(page.pageNumber)}
                      aria-label={`Open larger preview of page ${page.pageNumber}`}
                      className="group relative w-full h-64 rounded-xl border border-[#E5E1D6] bg-[#F4F2EC]/50 p-2 flex items-center justify-center overflow-hidden hover:border-[#176E64] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176E64]"
                    >
                      <img
                        src={page.dataUrl}
                        alt={`${fileName} — Page ${page.pageNumber} JPG preview`}
                        className="max-h-full max-w-full object-contain rounded-lg shadow-xs"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#0B0B0D]/80 text-white px-2.5 py-1 text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                        <ZoomIn className="h-3 w-3" aria-hidden="true" />
                        <span>Preview</span>
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid={`download-page-${page.pageNumber}`}
                    onClick={() => handleDownloadSinglePage(page)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E1D6] bg-[#F4F2EC] hover:border-[#176E64] hover:bg-[#EBF7F5] text-[#0B0B0D] px-4 py-2.5 text-xs font-bold transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-[#176E64]" aria-hidden="true" />
                    <span>Download JPG</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Honest Note & Prominent Privacy Badge under tool */}
      <div className="space-y-3 pt-1">
        <div className="rounded-2xl border border-[#E5E1D6] bg-[#F4F2EC] p-4 flex items-start gap-3 max-w-3xl mx-auto">
          <Info className="h-4 w-4 shrink-0 text-[#176E64] mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm text-[#4F4E55] leading-relaxed">
            Text in the JPG is part of the image, it cannot be selected or searched. For selectable text, keep the PDF.
          </p>
        </div>

        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#176E64]/30 bg-[#EBF7F5] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#115E59] text-center shadow-2xs">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#176E64]" aria-hidden="true" />
            <span>
              100% private. Your PDF is processed in your browser and never uploaded. Files never leave your device.
            </span>
          </div>
        </div>
      </div>

      {/* Larger Thumbnail Preview Lightbox */}
      {activePreviewPage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Page ${activePreviewPage.pageNumber} full preview`}
          onClick={() => setPreviewPageNum(null)}
          className="fixed inset-0 z-50 bg-[#0B0B0D]/75 backdrop-blur-xs p-4 sm:p-8 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white border border-[#E5E1D6] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E5E1D6] flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0B0B0D]">
                  Page {activePreviewPage.pageNumber} of {totalPages}
                </p>
                <p className="text-xs font-mono text-[#4F4E55]">
                  {activePreviewPage.width} × {activePreviewPage.height} px • {formatBytes(activePreviewPage.sizeBytes)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPageNum((p) => (p && p > 1 ? p - 1 : p))
                  }
                  disabled={activePreviewPage.pageNumber <= 1}
                  aria-label="Previous page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E1D6] text-[#0B0B0D] disabled:opacity-40 hover:border-[#176E64]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPageNum((p) =>
                      p && p < renderedPages.length ? p + 1 : p
                    )
                  }
                  disabled={activePreviewPage.pageNumber >= renderedPages.length}
                  aria-label="Next page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E1D6] text-[#0B0B0D] disabled:opacity-40 hover:border-[#176E64]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSinglePage(activePreviewPage)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#176E64] hover:bg-[#115E59] text-white px-4 py-2 text-xs font-bold"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download JPG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPageNum(null)}
                  aria-label="Close preview"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E1D6] text-[#4F4E55] hover:text-[#0B0B0D]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#F4F2EC] p-4 sm:p-6 flex items-center justify-center">
              <img
                src={activePreviewPage.dataUrl}
                alt={`${fileName} — Page ${activePreviewPage.pageNumber} full preview`}
                className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-md bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
