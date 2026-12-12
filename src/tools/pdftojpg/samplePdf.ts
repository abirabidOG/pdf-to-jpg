/**
 * Builds a clean, valid 3-page PDF document directly in memory in TypeScript
 * (~2.5 KB, zero dependencies) so visitors can test PDF -> JPG in one click.
 */
function buildPdfFromStreams(pageStreams: string[]): Uint8Array {
  const objects: string[] = [];

  // 1: Catalog
  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);

  // Page object IDs: 4, 5, 6 ... Font Bold = 3, Font Regular = 4 -> let's order cleanly:
  // 2: Pages
  // 3: Font Bold (/F1)
  // 4: Font Regular (/F2)
  // Pages: 5, 7, 9 ... with content streams at 6, 8, 10 ...
  const kidRefs = pageStreams.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidRefs} ] /Count ${pageStreams.length} >>\nendobj\n`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`
  );

  pageStreams.forEach((stream, idx) => {
    const pageObjNum = 5 + idx * 2;
    const contentObjNum = pageObjNum + 1;

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i);
  }
  return bytes;
}

export function createSamplePdfFile(): File {
  const page1 = [
    // Soft paper header band
    "0.957 0.949 0.925 rg 48 620 516 124 re f",
    // Brand accent bar (teal)
    "0.122 0.549 0.498 rg 48 620 516 8 re f",
    // Heading
    "0.043 0.043 0.051 rg BT /F1 28 Tf 72 694 Td (Brand Identity Summary) Tj ET",
    "0.310 0.306 0.333 rg BT /F2 13 Tf 72 664 Td (Sample Report PDF - Page 1 of 3 • Letter 612x792 pt) Tj ET",
    // Three colour swatch cards
    "0.345 0.275 0.965 rg 48 420 156 150 re f",
    "0.122 0.549 0.498 rg 228 420 156 150 re f",
    "0.043 0.043 0.051 rg 408 420 156 150 re f",
    "0.043 0.043 0.051 rg BT /F1 14 Tf 48 394 Td (Primary Iris #5846F6) Tj ET",
    "0.043 0.043 0.051 rg BT /F1 14 Tf 228 394 Td (Accent Teal #1F8C7F) Tj ET",
    "0.043 0.043 0.051 rg BT /F1 14 Tf 408 394 Td (Deep Ink #0B0B0D) Tj ET",
    "0.310 0.306 0.333 rg BT /F2 12 Tf 48 320 Td (Generated locally inside your browser to test multi-page PDF to JPG rendering.) Tj ET",
    "0.122 0.549 0.498 rg BT /F1 11 Tf 48 64 Td (Page 1) Tj ET\n",
  ].join("\n");

  const page2 = [
    "0.957 0.949 0.925 rg 48 650 516 94 re f",
    "0.345 0.275 0.965 rg 48 650 516 8 re f",
    "0.043 0.043 0.051 rg BT /F1 26 Tf 72 700 Td (Quarterly Metrics Overview) Tj ET",
    "0.310 0.306 0.333 rg BT /F2 13 Tf 72 674 Td (Sample Vector Bar Chart - Page 2 of 3) Tj ET",
    // Chart baseline + bars
    "0.898 0.882 0.839 rg 64 260 484 2 re f",
    "0.122 0.549 0.498 rg 88 262 72 160 re f",
    "0.345 0.275 0.965 rg 200 262 72 240 re f",
    "0.122 0.549 0.498 rg 312 262 72 210 re f",
    "0.345 0.275 0.965 rg 424 262 72 310 re f",
    "0.043 0.043 0.051 rg BT /F1 12 Tf 104 238 Td (Q1) Tj ET",
    "0.043 0.043 0.051 rg BT /F1 12 Tf 216 238 Td (Q2) Tj ET",
    "0.043 0.043 0.051 rg BT /F1 12 Tf 328 238 Td (Q3) Tj ET",
    "0.043 0.043 0.051 rg BT /F1 12 Tf 440 238 Td (Q4) Tj ET",
    "0.122 0.549 0.498 rg BT /F1 11 Tf 48 64 Td (Page 2) Tj ET\n",
  ].join("\n");

  const page3 = [
    "0.043 0.043 0.051 rg 48 480 516 264 re f",
    "1 1 1 rg BT /F1 30 Tf 76 664 Td (Design System Sign-Off) Tj ET",
    "0.922 0.969 0.961 rg BT /F2 14 Tf 76 626 Td (Typography scale, brand colours, and print export settings verified.) Tj ET",
    "0.122 0.549 0.498 rg 76 520 180 44 re f",
    "1 1 1 rg BT /F1 13 Tf 102 537 Td (Ready for Production) Tj ET",
    "0.310 0.306 0.333 rg BT /F2 12 Tf 48 390 Td (Compare Screen 150 DPI and Print 300 DPI output sizes to see sharper text edges.) Tj ET",
    "0.122 0.549 0.498 rg BT /F1 11 Tf 48 64 Td (Page 3) Tj ET\n",
  ].join("\n");

  const pdfBytes = buildPdfFromStreams([page1, page2, page3]);
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  return new File([copy.buffer], "sample-brand-report.pdf", {
    type: "application/pdf",
  });
}
