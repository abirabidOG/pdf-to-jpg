import { Link } from "react-router-dom";
import {
  Monitor,
  Printer,
  Sliders,
  ArrowRight,
  Image as ImageIcon,
  Maximize2,
  Zap,
} from "lucide-react";

interface CrossLinkItem {
  id: string;
  href: string;
  title: string;
  cta: string;
  icon: "extract" | "resize" | "webp";
  isLive: boolean;
}

const CROSS_LINKS: CrossLinkItem[] = [
  {
    id: "extract-images-from-pdf",
    href: "/extract-images-from-pdf",
    title: "Need the pictures inside the PDF instead? Try Extract Images from PDF",
    cta: "Open Extract Images from PDF",
    icon: "extract",
    isLive: true,
  },
  {
    id: "image-resizer",
    href: "/image-resizer",
    title: "Need the pages at a different size? Try Image Resizer",
    cta: "Open Image Resizer",
    icon: "resize",
    isLive: true,
  },
  {
    id: "webptools",
    href: "/webptools",
    title: "Need lighter images for the web? Try WEBPTools",
    cta: "Open WEBPTools",
    icon: "webp",
    isLive: true,
  },
];

export default function SeoSection() {
  const visibleLinks = CROSS_LINKS.filter((item) => item.isLive);

  return (
    <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-16">
      {/* SECTION 1: H2 Every page, as an image you can actually use */}
      <div className="rounded-2xl bg-[#F4F2EC] border border-[#E5E1D6] p-6 sm:p-10 space-y-6">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[#176E64] border border-[#E5E1D6]">
            <span>Client-Side PDF Rendering</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
            Every page, as an image you can actually use
          </h2>
          <p className="text-sm sm:text-base text-[#4F4E55] leading-relaxed">
            Whether you need slide previews from a client deck, clean images of signed documents, or
            individual pages ready for Canva, pitch decks, and social carousels, converting PDF pages
            directly inside your browser gives you instant JPGs without uploading confidential files
            to anyone&apos;s server.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#E5E1D6] p-5 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#176E64]">
              Powered by pdf.js
            </p>
            <p className="text-sm font-bold text-[#0B0B0D]">100% local rendering</p>
            <p className="text-xs text-[#4F4E55] leading-relaxed">
              Every page renders natively on your computer or phone canvas, keeping contracts and statements completely private.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E5E1D6] p-5 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#176E64]">
              Single or Full ZIP
            </p>
            <p className="text-sm font-bold text-[#0B0B0D]">Cleanly numbered files</p>
            <p className="text-xs text-[#4F4E55] leading-relaxed">
              Save a single page directly or grab the whole document in one ZIP named report-page-01.jpg, report-page-02.jpg, and so on.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E5E1D6] p-5 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#176E64]">
              Live Re-Encoding
            </p>
            <p className="text-sm font-bold text-[#0B0B0D]">Control DPI &amp; Quality</p>
            <p className="text-xs text-[#4F4E55] leading-relaxed">
              Switch Screen (150 DPI) or Print (300 DPI) and adjust JPG quality from 60 to 100—every thumbnail updates before download.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 2: H2 Screen or print, which quality do you need? */}
      <div className="space-y-8">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
            Screen or print, which quality do you need?
          </h2>
          <p className="text-sm sm:text-base text-[#4F4E55] leading-relaxed">
            Match output resolution to where your JPG pages are headed.
          </p>
        </div>

        {/* 3 Short Points Required by Prompt */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[#E5E1D6] bg-white p-6 space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#176E64]">
              <Monitor className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#0B0B0D]">
              Screen size for sharing and slides
            </h3>
            <p className="text-xs sm:text-sm text-[#4F4E55] leading-relaxed">
              150 DPI produces crisp full-page JPGs around 1275×1650 px on US Letter—fast to render, quick to share in Slack or decks, and lightweight in email attachments.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E1D6] bg-white p-6 space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#176E64]">
              <Printer className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#0B0B0D]">
              Print size for documents
            </h3>
            <p className="text-xs sm:text-sm text-[#4F4E55] leading-relaxed">
              300 DPI doubles pixel dimensions cleanly so small legal print, financial figures, intricate vectors, and zoomable mockups stay sharp.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E1D6] bg-white p-6 space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#176E64]">
              <Sliders className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#0B0B0D]">
              Higher quality means bigger files
            </h3>
            <p className="text-xs sm:text-sm text-[#4F4E55] leading-relaxed">
              Slide JPG quality toward 60–80 for compact image payloads, or leave it at 90 (or up to 100) when preserving crisp type edges matters most.
            </p>
          </div>
        </div>
      </div>

      {/* CROSS-LINKS */}
      {visibleLinks.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#4F4E55] text-center">
            More Free Client-Side Tools
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
            {visibleLinks.map((link) => (
              <Link
                key={link.id}
                to={link.href}
                className="group rounded-2xl border border-[#E5E1D6] bg-[#F4F2EC] hover:bg-[#EBF7F5] hover:border-[#176E64]/40 p-5 flex flex-col justify-between gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176E64]"
              >
                <div className="space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#176E64] border border-[#E5E1D6]">
                    {link.icon === "extract" ? (
                      <ImageIcon className="h-4 w-4" aria-hidden="true" />
                    ) : link.icon === "resize" ? (
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Zap className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#0B0B0D] group-hover:text-[#176E64] transition-colors">
                    {link.title}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176E64]">
                  <span>{link.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
