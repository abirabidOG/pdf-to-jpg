export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: "How do I convert a PDF page to JPG?",
    answer:
      "Drag and drop your PDF into the workspace or click Browse Files. Every page renders in your browser as a thumbnail—click Download JPG on any single page or Download all pages as ZIP.",
  },
  {
    question: "Is there a file size limit?",
    answer:
      "Yes, you can convert PDF files up to 25 MB directly in your browser with no page-count restriction and zero watermarks.",
  },
  {
    question: "Will the text stay sharp?",
    answer:
      "Yes. Choose Print (300 DPI) for dense contracts, crisp small typography, and archival readability, or Screen (150 DPI) when you want lighter JPG files for slide decks and web sharing. Keep JPG quality at 90 or higher to avoid compression fuzz around letters.",
  },
  {
    question: "Can I convert just one page?",
    answer:
      "Every page in your PDF gets its own Download JPG button and larger preview modal, so you can save just the single page you need or download the entire document as a ZIP.",
  },
  {
    question: "Is my PDF uploaded anywhere?",
    answer:
      "Never. Your PDF is parsed and rendered entirely inside your browser using Mozilla pdf.js and HTML5 Canvas. Contracts, statements, and invoices never leave your device.",
  },
];
