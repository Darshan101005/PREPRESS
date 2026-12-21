import { PDFDocument, PDFName, StandardFonts, cmyk, rgb } from "pdf-lib";
import { mmToPt } from "./print-standards";

export async function generateSampleCollegeReportPdf(): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pageW = mmToPt(210);
  const pageH = mmToPt(297);

  const chapterTitles = [
    "FINAL YEAR ENGINEERING PROJECT REPORT",
    "CHAPTER 2: STRUCTURAL MATERIALS & TOLERANCE ANALYSIS",
    "CHAPTER 3: LABORATORY TEST BENCH RESULTS",
    "CHAPTER 4: THERMAL STRESS & BOUNDARY VALIDATION",
    "",
    "CHAPTER 5: CONCLUSION, REFERENCES & SIGN-OFF",
  ];

  for (let p = 1; p <= 6; p++) {
    const page = pdfDoc.addPage([pageW, pageH]);

    if (p === 5) {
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
      "Paper Size Check: This sample is laid out on ISO A4 (210 x 297 mm) to match standard",
      "campus and office print trays, while intentionally placing text too close to the binding",
      "spine and bottom roller edge so you can test margin detection and one-click Auto-Fix.",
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

export async function generateSampleRgbPosterPdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const w = mmToPt(210);
  const h = mmToPt(297);
  const page = doc.addPage([w, h]);

  page.drawRectangle({ x: 0, y: h - mmToPt(95), width: w, height: mmToPt(95), color: rgb(0, 0.96, 0.35) });
  page.drawRectangle({ x: mmToPt(18), y: h - mmToPt(175), width: mmToPt(82), height: mmToPt(68), color: rgb(0.05, 0.35, 1) });
  page.drawRectangle({ x: mmToPt(110), y: h - mmToPt(175), width: mmToPt(82), height: mmToPt(68), color: rgb(1, 0.34, 0) });
  page.drawRectangle({ x: mmToPt(18), y: mmToPt(32), width: w - mmToPt(36), height: mmToPt(74), color: rgb(0.03, 0.04, 0.06) });

  page.drawText("RGB TO CMYK SOFT-PROOF SAMPLE", {
    x: mmToPt(18),
    y: h - mmToPt(36),
    size: 20,
    font: fontBold,
    color: rgb(0.02, 0.08, 0.05),
  });
  page.drawText("Bright neon green, electric blue, and vivid orange shift duller in CMYK.", {
    x: mmToPt(18),
    y: h - mmToPt(52),
    size: 11,
    font: fontReg,
    color: rgb(0.02, 0.08, 0.05),
  });
  page.drawText("ELECTRIC BLUE (OUT OF GAMUT)", {
    x: mmToPt(24),
    y: h - mmToPt(140),
    size: 10,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("VIVID RGB ORANGE", {
    x: mmToPt(122),
    y: h - mmToPt(140),
    size: 10,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("HEAVY DARK FILL AREA (HIGH TAC INK TEST)", {
    x: mmToPt(28),
    y: mmToPt(68),
    size: 12,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Switch between CMYK Soft-Proof, Out-of-Gamut, TAC Heatmap, and C/M/Y/K plates.", {
    x: mmToPt(18),
    y: mmToPt(16),
    size: 9.5,
    font: fontReg,
    color: rgb(0, 0, 0),
  });

  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], "Sample_Neon_RGB_Flyer.pdf", {
    type: "application/pdf",
  });
}

export async function generateSamplePackagingPdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const bleed = mmToPt(3);
  const trimW = mmToPt(180);
  const trimH = mmToPt(120);
  const page = doc.addPage([trimW + bleed * 2, trimH + bleed * 2]);
  page.setMediaBox(0, 0, trimW + bleed * 2, trimH + bleed * 2);
  page.setBleedBox(0, 0, trimW + bleed * 2, trimH + bleed * 2);
  page.setTrimBox(bleed, bleed, trimW, trimH);

  const makeSpotColorSpace = (spotName: string, altCmyk: [number, number, number, number]) => {
    const fnDict = doc.context.obj({
      FunctionType: 2,
      Domain: [0, 1],
      C0: [0, 0, 0, 0],
      C1: altCmyk,
      N: 1,
    });
    return doc.context.obj([
      PDFName.of("Separation"),
      PDFName.of(spotName),
      PDFName.of("DeviceCMYK"),
      fnDict,
    ]);
  };

  const csDict = doc.context.obj({
    CS_Cut: makeSpotColorSpace("CutContour", [0, 1, 0, 0]),
    CS_Crease: makeSpotColorSpace("Crease", [1, 0, 0, 0]),
    CS_UV: makeSpotColorSpace("Spot_UV", [0, 0.5, 1, 0]),
    CS_PmsA: makeSpotColorSpace("PANTONE#20185#20C", [0, 0.91, 0.76, 0]),
    CS_PmsB: makeSpotColorSpace("Pantone#20185C", [0, 0.91, 0.76, 0]),
  });

  const gsDict = doc.context.obj({
    GS_OP: doc.context.obj({ Type: PDFName.of("ExtGState"), OP: true, op: true, OPM: 1 }),
  });

  const res = page.node.Resources();
  if (res) {
    res.set(PDFName.of("ColorSpace"), csDict);
    res.set(PDFName.of("ExtGState"), gsDict);
  }

  page.drawRectangle({
    x: 0,
    y: 0,
    width: trimW + bleed * 2,
    height: trimH + bleed * 2,
    color: cmyk(0.06, 0.01, 0.08, 0),
  });
  page.drawRectangle({
    x: bleed,
    y: bleed,
    width: trimW,
    height: trimH,
    borderColor: cmyk(0, 1, 0, 0),
    borderWidth: 0.75,
  });
  page.drawLine({
    start: { x: bleed + mmToPt(60), y: bleed },
    end: { x: bleed + mmToPt(60), y: bleed + trimH },
    thickness: 0.75,
    color: cmyk(1, 0, 0, 0),
    dashArray: [4, 3],
  });
  page.drawLine({
    start: { x: bleed + mmToPt(120), y: bleed },
    end: { x: bleed + mmToPt(120), y: bleed + trimH },
    thickness: 0.75,
    color: cmyk(1, 0, 0, 0),
    dashArray: [4, 3],
  });

  page.drawText("PACKAGING CARTON DIELINE SAMPLE", {
    x: bleed + mmToPt(10),
    y: bleed + trimH - mmToPt(18),
    size: 13,
    font: fontBold,
    color: cmyk(0, 0, 0, 1),
  });
  page.drawText("Includes CutContour, Crease, Spot_UV, 3 mm BleedBox & duplicate Pantone 185 C", {
    x: bleed + mmToPt(10),
    y: bleed + trimH - mmToPt(28),
    size: 8.5,
    font: fontReg,
    color: cmyk(0, 0, 0, 0.8),
  });

  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], "Sample_Carton_Packaging_Dieline.pdf", {
    type: "application/pdf",
  });
}

export async function generateSampleDpiPdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([mmToPt(210), mmToPt(297)]);

  const makeImgBytes = async (w: number, h: number, label: string, accent: string) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.max(12, Math.round(h * 0.14))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(label, w / 2, h / 2 + Math.round(h * 0.05));
    const b = await new Promise<Blob>((r) => c.toBlob((x) => r(x!), "image/jpeg", 0.92));
    return b.arrayBuffer();
  };

  const hiResImg = await doc.embedJpg(await makeImgBytes(1200, 600, "300+ PPI SHARP IMAGE", "#15803d"));
  const lowResImg = await doc.embedJpg(await makeImgBytes(320, 180, "LOW RES 85 PPI", "#ea580c"));

  page.drawText("EFFECTIVE IMAGE DPI TEST SHEET", {
    x: mmToPt(18),
    y: mmToPt(275),
    size: 16,
    font: fontBold,
    color: rgb(0.11, 0.2, 0.16),
  });

  page.drawImage(hiResImg, {
    x: mmToPt(18),
    y: mmToPt(180),
    width: mmToPt(95),
    height: mmToPt(48),
  });
  page.drawImage(lowResImg, {
    x: mmToPt(18),
    y: mmToPt(80),
    width: mmToPt(120),
    height: mmToPt(68),
  });

  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], "Sample_Mixed_DPI_Images.pdf", {
    type: "application/pdf",
  });
}

export async function generateSampleBookletPdf(): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= 6; i++) {
    const page = doc.addPage([mmToPt(148), mmToPt(210)]);
    page.drawRectangle({
      x: mmToPt(12),
      y: mmToPt(12),
      width: mmToPt(124),
      height: mmToPt(186),
      borderColor: rgb(0.09, 0.64, 0.29),
      borderWidth: 1,
    });
    page.drawText(`BOOKLET PAGE ${i}`, {
      x: mmToPt(36),
      y: mmToPt(120),
      size: 18,
      font: fontBold,
      color: rgb(0.11, 0.2, 0.16),
    });
    page.drawText("6-page A5 sample (requires +2 blank pages for 8-page saddle-stitch).", {
      x: mmToPt(20),
      y: mmToPt(102),
      size: 8.5,
      font: fontReg,
      color: rgb(0.32, 0.4, 0.36),
    });
  }

  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], "Sample_6Page_A5_Booklet.pdf", {
    type: "application/pdf",
  });
}
