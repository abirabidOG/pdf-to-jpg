// Google Analytics 4 Event Tracker for PDF to JPG

export function trackEvent(action: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }

  try {
    window.gtag("event", action, params);
  } catch (error) {
    console.error("Failed to send GA4 event", error);
  }
}

export function trackPdfConverted(params: {
  pageCount: number;
  dpi: number;
  quality: number;
  source: "upload" | "sample" | "settings";
}) {
  trackEvent("pdf_converted", {
    page_count: params.pageCount,
    dpi: params.dpi,
    jpg_quality: params.quality,
    trigger_source: params.source,
  });
}

export function trackDownloadPageJpg(params: {
  pageNumber: number;
  fileName: string;
}) {
  trackEvent("download_page_jpg", {
    page_number: params.pageNumber,
    file_name: params.fileName,
  });
}

/**
 * Fired on multi-page or all-page ZIP download.
 * Structured so `download_all_pages_zip` is easy to mark as a Key Event in GA4.
 */
export function trackDownloadAllPagesZip(params: {
  pageCount: number;
  fileName: string;
}) {
  trackEvent("download_all_pages_zip", {
    event_category: "Conversion",
    event_label: "ZIP Download All PDF Pages",
    value: 1,
    page_count: params.pageCount,
    file_name: params.fileName,
  });
}
