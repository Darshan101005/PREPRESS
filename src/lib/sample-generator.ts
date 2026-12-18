import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { mmToPt } from "./print-standards";

/**
 * Generates a realistic 6-page College Project Report PDF in browser memory:
 * - Pages 1–4 & 6 demonstrate classic print traps (US Letter vs A4, left margin too close for binding,
 *   bottom page number inside 12.7 mm inkjet roller clip zone, and micro 6pt footnote)
 * - Page 5 is intentionally BLANK so the page-wise bottom strip & blank-page remover show real action!
 */
export async function generateSampleCollegeReportPdf(): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // US Letter (215.9 x 279.4 mm) to trigger real A4 size-mismatch detection
  const pageW = mmToPt(215.9);
  const pageH = mmToPt(279.4);

  const chapterTitles = [
    "FINAL YEAR ENGINEERING PROJECT REPORT",
    "CHAPTER 2: STRUCTURAL MATERIALS & TOLERANCE ANALYSIS",
    "CHAPTER 3: LABORATORY TEST BENCH RESULTS",
    "CHAPTER 4: THERMAL STRESS & BOUNDARY VALIDATION",
    "", // Page 5 intentionally blank!
    "CHAPTER 5: CONCLUSION, REFERENCES & SIGN-OFF",
  ];

  for (let p = 1; p <= 6; p++) {
    const page = pdfDoc.addPage([pageW, pageH]);

    if (p === 5) {
      // Deliberate accidental blank page (common in Word/LaTeX exports)
      continue;
    }

    const isSafePage = p === 3;
    const leftOffsetMm = isSafePage ? 22 : 6.5;

    page.drawRectangle({
      x: mmToPt(leftOffsetMm),
      y: pageH - mmToPt(32),
      width: pageW - mmToPt(leftOffsetMm + 16),
      height: mmToPt(18),
      color: rgb(0.93, 0.98, 0.94),
    });

    page.drawText(chapterTitles[p - 1], {
      x: mmToPt(leftOffsetMm + 2),
      y: pageH - mmToPt(25),
      size: 13.5,
      font: fontBold,
      color: rgb(0.06, 0.14, 0.1),
    });

    const paragraphs = [
      `Section ${p}.1 Overview: This sample college project demonstrates real print-shop failures`,
      "that ruin student reports right before submission deadlines. Notice how this page layout",
      isSafePage
        ? "maintains a clean 22 mm inner margin and safely raised page number footer."
        : "starts only 6.5 mm from the left paper edge, colliding with spiral holes and spine glue.",
      "",
      "Paper Size Trap: Word and Google Docs frequently default to US Letter (215.9 x 279.4 mm),",
      "whereas campus print shops load ISO A4 (210 x 297 mm) trays. Without preflight, printers",
      "silently shrink text or clip outer borders and footers.",
      "",
      "Physical Scale Check: Open the Real-Size 3D Desk or 1:1 Card Scale tab to verify exact",
      "printed millimeters of diagrams, tables, and captions before paying for color copies.",
    ];

    let cursorY = pageH - mmToPt(45);
    for (const line of paragraphs) {
      if (line) {
        page.drawText(line, {
          x: mmToPt(leftOffsetMm),
          y: cursorY,
          size: 10.8,
          font: fontRegular,
          color: rgb(0.14, 0.17, 0.15),
        });
      }
      cursorY -= mmToPt(7);
    }

    // Schematic figure box for Real-Size measurement testing
    page.drawRectangle({
      x: mmToPt(leftOffsetMm + 4),
      y: mmToPt(76),
      width: mmToPt(118),
      height: mmToPt(64),
      borderColor: rgb(0.92, 0.36, 0.05),
      borderWidth: 1.5,
      color: rgb(0.99, 0.96, 0.93),
    });
    page.drawText(`Figure ${p}.1: System Calibration Blueprint (118 x 64 mm)`, {
      x: mmToPt(leftOffsetMm + 10),
      y: mmToPt(128),
      size: 10,
      font: fontBold,
      color: rgb(0.65, 0.22, 0.05),
    });
    page.drawText("Inspect this diagram in 3D Bound Book or Real-Size 3D Desk.", {
      x: mmToPt(leftOffsetMm + 10),
      y: mmToPt(114),
      size: 9.5,
      font: fontRegular,
      color: rgb(0.3, 0.27, 0.24),
    });

    if (p === 1 || p === 4) {
      page.drawText(
        "*Micro 6pt footnote: Difficult to read on inkjet plain paper after fiber ink spread.",
        {
          x: mmToPt(leftOffsetMm),
          y: mmToPt(32),
          size: 6,
          font: fontRegular,
          color: rgb(0.42, 0.44, 0.42),
        }
      );
    }

    // Pages 1, 2, 4, 6 place page number inside bottom 12 mm roller clip zone!
    const footerYmm = isSafePage ? 19 : 6.2;
    page.drawText(`Page ${p} of 6  |  Department of Engineering`, {
      x: mmToPt(60),
      y: mmToPt(footerYmm),
      size: 10,
      font: fontBold,
      color: rgb(0.08, 0.12, 0.1),
    });
  }

  const bytes = await pdfDoc.save();
  return new File([new Uint8Array(bytes)], "Sample_College_Project_Report.pdf", {
    type: "application/pdf",
  });
}

export async function generateSamplePhotoLabImage(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 1600, 900);
  grad.addColorStop(0, "#0f1f18");
  grad.addColorStop(0.52, "#15803d");
  grad.addColorStop(1, "#ea580c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1600, 900);

  ctx.fillStyle = "rgba(255, 247, 237, 0.88)";
  ctx.beginPath();
  ctx.arc(1240, 260, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(15, 31, 24, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(420, 440, 880, 600);
  ctx.quadraticCurveTo(1260, 720, 1600, 520);
  ctx.lineTo(1600, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 42px sans-serif";
  ctx.fillText("LEFT EDGE DETAIL", 38, 460);
  ctx.textAlign = "right";
  ctx.fillText("RIGHT EDGE DETAIL", 1562, 460);
  ctx.textAlign = "center";
  ctx.font = "700 54px sans-serif";
  ctx.fillText("STUDIO PHOTO LAB SAMPLE (1600 × 900 px)", 800, 420);
  ctx.font = "500 28px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillText("16:9 Ratio: See exact 4×6 and 5×7 edge crop before lab printing", 800, 480);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.94)
  );
  return new File([blob], "Studio_Photo_16x9_Sample.jpg", { type: "image/jpeg" });
}
