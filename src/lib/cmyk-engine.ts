export type CmykProfileId =
  | "fogra39"
  | "fogra51"
  | "swop-v2"
  | "gracol-2013"
  | "fogra52-uncoated"
  | "newsprint";

export interface CmykProfileSpec {
  id: CmykProfileId;
  name: string;
  shortName: string;
  region: string;
  paperType: string;
  maxTacPercent: number;
  gcrStrength: number;
  dotGain: number;
  gamutCompression: number;
  paperTintRgb: [number, number, number];
  description: string;
}

export const CMYK_PROFILES: CmykProfileSpec[] = [
  {
    id: "fogra39",
    name: "ISO Coated v2 (FOGRA39)",
    shortName: "FOGRA39 Coated",
    region: "India / Europe / Asia",
    paperType: "Coated Gloss & Matte Offset",
    maxTacPercent: 300,
    gcrStrength: 0.72,
    dotGain: 0.14,
    gamutCompression: 0.86,
    paperTintRgb: [252, 252, 249],
    description: "Universal commercial offset coated standard across India, Europe, and Asia (300% max ink).",
  },
  {
    id: "fogra51",
    name: "PSO Coated v3 (FOGRA51)",
    shortName: "FOGRA51 Coated v3",
    region: "Europe / Modern ISO 12647-2",
    paperType: "Modern Bright-White Coated",
    maxTacPercent: 300,
    gcrStrength: 0.76,
    dotGain: 0.13,
    gamutCompression: 0.88,
    paperTintRgb: [254, 254, 255],
    description: "Modern OBA-brightened coated sheetfed standard used by contemporary press RIPs.",
  },
  {
    id: "swop-v2",
    name: "US Web Coated (SWOP) v2",
    shortName: "SWOP v2 (US)",
    region: "United States / North America",
    paperType: "Coated Web Offset & Magazines",
    maxTacPercent: 300,
    gcrStrength: 0.74,
    dotGain: 0.17,
    gamutCompression: 0.84,
    paperTintRgb: [250, 249, 244],
    description: "Classic North American publication and magazine coated press profile.",
  },
  {
    id: "gracol-2013",
    name: "GRACoL 2013 (CRPC6)",
    shortName: "GRACoL 2013",
    region: "United States Commercial",
    paperType: "Premium Commercial Coated",
    maxTacPercent: 320,
    gcrStrength: 0.7,
    dotGain: 0.13,
    gamutCompression: 0.89,
    paperTintRgb: [253, 253, 252],
    description: "High-grade commercial sheetfed offset standard with 320% ink ceiling.",
  },
  {
    id: "fogra52-uncoated",
    name: "PSO Uncoated (FOGRA52)",
    shortName: "Uncoated (260% TAC)",
    region: "Global Uncoated Offset",
    paperType: "80–120 gsm Uncoated Bond",
    maxTacPercent: 260,
    gcrStrength: 0.82,
    dotGain: 0.22,
    gamutCompression: 0.76,
    paperTintRgb: [247, 245, 238],
    description: "Absorbent uncoated paper profile with strict 260% ink ceiling to prevent curling and set-off.",
  },
  {
    id: "newsprint",
    name: "Newsprint / Porous Web (SNAP)",
    shortName: "Newsprint (240% TAC)",
    region: "Global Newsprint",
    paperType: "Porous Newsprint Stock",
    maxTacPercent: 240,
    gcrStrength: 0.86,
    dotGain: 0.28,
    gamutCompression: 0.68,
    paperTintRgb: [236, 233, 222],
    description: "Strict 240% max ink coverage for absorbent porous web stocks.",
  },
];

export function getCmykProfile(id: CmykProfileId): CmykProfileSpec {
  return CMYK_PROFILES.find((p) => p.id === id) ?? CMYK_PROFILES[0];
}

export type CmykProofViewMode =
  | "original"
  | "soft-proof"
  | "gamut-mask"
  | "tac-heatmap"
  | "plate-c"
  | "plate-m"
  | "plate-y"
  | "plate-k";

export interface CmykCanvasStats {
  profileId: CmykProfileId;
  maxTacLimit: number;
  avgCyanPercent: number;
  avgMagentaPercent: number;
  avgYellowPercent: number;
  avgBlackPercent: number;
  avgTotalInkPercent: number;
  peakTacPercent: number;
  overTacAreaPercent: number;
  outOfGamutAreaPercent: number;
  hasRichBlackRisk: boolean;
}

export function rgbToCmykPixel(
  r: number,
  g: number,
  b: number,
  profile: CmykProfileSpec,
  preservePureK = true
): [number, number, number, number, boolean] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const maxCh = Math.max(rn, gn, bn);
  const minCh = Math.min(rn, gn, bn);
  const chroma = maxCh - minCh;

  const isOutOfGamut =
    (gn > 0.72 && rn < 0.35 && bn < 0.45 && chroma > 0.48) ||
    (bn > 0.78 && rn < 0.25 && gn < 0.55 && chroma > 0.52) ||
    (rn > 0.88 && gn > 0.25 && gn < 0.6 && bn < 0.15 && chroma > 0.68) ||
    (rn > 0.75 && bn > 0.72 && gn < 0.25 && chroma > 0.55);

  if (preservePureK && chroma < 0.035) {
    const lum = 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
    const kOnly = Math.max(0, Math.min(1, 1 - lum));
    return [0, 0, 0, kOnly, false];
  }

  let c = 1 - rn;
  let m = 1 - gn;
  let y = 1 - bn;
  const kRaw = Math.min(c, m, y);

  if (kRaw >= 0.999) {
    return [0, 0, 0, 1, false];
  }

  const gcr = profile.gcrStrength;
  const k = kRaw * (0.55 + 0.45 * gcr);
  const inv = Math.max(0.001, 1 - k);

  c = Math.max(0, Math.min(1, (c - k) / inv));
  m = Math.max(0, Math.min(1, (m - k) / inv));
  y = Math.max(0, Math.min(1, (y - k) / inv));

  const maxTac = profile.maxTacPercent / 100;
  const sum = c + m + y + k;
  let kFinal = k;
  if (sum > maxTac) {
    const excess = sum - maxTac;
    const cmySum = c + m + y;
    if (cmySum > 0.001) {
      const scale = Math.max(0, (cmySum - excess) / cmySum);
      c *= scale;
      m *= scale;
      y *= scale;
      kFinal = Math.min(1, kFinal + excess * 0.28);
    }
  }

  return [
    Math.max(0, Math.min(1, c)),
    Math.max(0, Math.min(1, m)),
    Math.max(0, Math.min(1, y)),
    Math.max(0, Math.min(1, kFinal)),
    isOutOfGamut,
  ];
}

export function cmykToSimulatedRgb(
  c: number,
  m: number,
  y: number,
  k: number,
  profile: CmykProfileSpec
): [number, number, number] {
  const dg = profile.dotGain;
  const applyGain = (v: number) => Math.min(1, v + dg * v * (1 - v));
  const cg = applyGain(c);
  const mg = applyGain(m);
  const yg = applyGain(y);
  const kg = applyGain(k);

  const [pr, pg, pb] = profile.paperTintRgb;
  const comp = profile.gamutCompression;

  const rRaw = (1 - Math.min(1, cg * 0.92 + mg * 0.14 + yg * 0.04)) * (1 - kg * 0.96);
  const gRaw = (1 - Math.min(1, cg * 0.18 + mg * 0.88 + yg * 0.12)) * (1 - kg * 0.96);
  const bRaw = (1 - Math.min(1, cg * 0.06 + mg * 0.22 + yg * 0.86)) * (1 - kg * 0.95);

  const gray = 0.299 * rRaw + 0.587 * gRaw + 0.114 * bRaw;
  const r = Math.round((gray + (rRaw - gray) * comp) * pr);
  const g = Math.round((gray + (gRaw - gray) * comp) * pg);
  const b = Math.round((gray + (bRaw - gray) * comp) * pb);

  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
  ];
}

export function analyzeCanvasCmyk(
  sourceCanvas: HTMLCanvasElement,
  profileId: CmykProfileId,
  preservePureK = true
): CmykCanvasStats {
  const profile = getCmykProfile(profileId);
  const maxSampleEdge = 420;
  const scale = Math.min(1, maxSampleEdge / Math.max(sourceCanvas.width, sourceCanvas.height, 1));
  const sw = Math.max(1, Math.round(sourceCanvas.width * scale));
  const sh = Math.max(1, Math.round(sourceCanvas.height * scale));

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  const ctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      profileId,
      maxTacLimit: profile.maxTacPercent,
      avgCyanPercent: 0,
      avgMagentaPercent: 0,
      avgYellowPercent: 0,
      avgBlackPercent: 0,
      avgTotalInkPercent: 0,
      peakTacPercent: 0,
      overTacAreaPercent: 0,
      outOfGamutAreaPercent: 0,
      hasRichBlackRisk: false,
    };
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sw, sh);
  ctx.drawImage(sourceCanvas, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  const totalPx = sw * sh;
  let sumC = 0;
  let sumM = 0;
  let sumY = 0;
  let sumK = 0;
  let peakTac = 0;
  let overTacCount = 0;
  let outOfGamutCount = 0;
  let richBlackDarkPixels = 0;

  const neutralBaselineProfile: CmykProfileSpec = {
    ...CMYK_PROFILES[0],
    maxTacPercent: 400,
    gcrStrength: 0.72,
  };

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const [cRaw, mRaw, yRaw, kRaw, oog] = rgbToCmykPixel(
      r,
      g,
      b,
      neutralBaselineProfile,
      preservePureK
    );
    const pixelTacPct = Math.min(400, (cRaw + mRaw + yRaw + kRaw) * 100);

    sumC += cRaw;
    sumM += mRaw;
    sumY += yRaw;
    sumK += kRaw;

    if (pixelTacPct > peakTac) peakTac = pixelTacPct;
    if (pixelTacPct > profile.maxTacPercent) overTacCount++;
    if (oog) outOfGamutCount++;
    if (r < 32 && g < 32 && b < 32 && Math.max(r, g, b) - Math.min(r, g, b) >= 6) {
      richBlackDarkPixels++;
    }
  }

  const avgC = (sumC / totalPx) * 100;
  const avgM = (sumM / totalPx) * 100;
  const avgY = (sumY / totalPx) * 100;
  const avgK = (sumK / totalPx) * 100;

  return {
    profileId,
    maxTacLimit: profile.maxTacPercent,
    avgCyanPercent: Number(avgC.toFixed(1)),
    avgMagentaPercent: Number(avgM.toFixed(1)),
    avgYellowPercent: Number(avgY.toFixed(1)),
    avgBlackPercent: Number(avgK.toFixed(1)),
    avgTotalInkPercent: Number((avgC + avgM + avgY + avgK).toFixed(1)),
    peakTacPercent: Math.round(peakTac),
    overTacAreaPercent: Number(((overTacCount / totalPx) * 100).toFixed(2)),
    outOfGamutAreaPercent: Number(((outOfGamutCount / totalPx) * 100).toFixed(2)),
    hasRichBlackRisk: richBlackDarkPixels / totalPx > 0.008,
  };
}

export function renderCmykProofDataUrl(
  sourceCanvas: HTMLCanvasElement,
  profileId: CmykProfileId,
  mode: CmykProofViewMode,
  preservePureK = true
): string {
  if (mode === "original") {
    return sourceCanvas.toDataURL("image/jpeg", 0.92);
  }

  const profile = getCmykProfile(profileId);
  const maxEdge = 1100;
  const scale = Math.min(1, maxEdge / Math.max(sourceCanvas.width, sourceCanvas.height, 1));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) return sourceCanvas.toDataURL("image/jpeg", 0.9);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];

    const [c, m, y, k, oog] = rgbToCmykPixel(r, g, b, profile, preservePureK);

    if (mode === "soft-proof") {
      const [sr, sg, sb] = cmykToSimulatedRgb(c, m, y, k, profile);
      px[i] = sr;
      px[i + 1] = sg;
      px[i + 2] = sb;
    } else if (mode === "gamut-mask") {
      if (oog) {
        px[i] = 234;
        px[i + 1] = 88;
        px[i + 2] = 12;
      } else {
        const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        const dim = Math.round(gray * 0.55 + 115);
        px[i] = dim;
        px[i + 1] = dim;
        px[i + 2] = dim;
      }
    } else if (mode === "tac-heatmap") {
      const tacRaw =
        (1 - r / 255 + (1 - g / 255) + (1 - b / 255)) * 100 * (1 - profile.gcrStrength * 0.25) +
        k * 100 * 0.35;
      const tac = Math.min(400, Math.max((c + m + y + k) * 100, tacRaw));
      if (tac < 15) {
        px[i] = 250;
        px[i + 1] = 252;
        px[i + 2] = 248;
      } else if (tac > profile.maxTacPercent) {
        px[i] = 220;
        px[i + 1] = 38;
        px[i + 2] = 38;
      } else if (tac > profile.maxTacPercent - 30) {
        px[i] = 234;
        px[i + 1] = 88;
        px[i + 2] = 12;
      } else if (tac > profile.maxTacPercent * 0.65) {
        px[i] = 234;
        px[i + 1] = 179;
        px[i + 2] = 8;
      } else {
        const t = Math.min(1, tac / (profile.maxTacPercent * 0.65));
        px[i] = Math.round(236 - t * 140);
        px[i + 1] = Math.round(253 - t * 50);
        px[i + 2] = Math.round(243 - t * 120);
      }
    } else if (mode === "plate-c") {
      px[i] = Math.round(255 * (1 - c * 0.92));
      px[i + 1] = Math.round(255 * (1 - c * 0.22));
      px[i + 2] = Math.round(255 * (1 - c * 0.04));
    } else if (mode === "plate-m") {
      px[i] = Math.round(255 * (1 - m * 0.08));
      px[i + 1] = Math.round(255 * (1 - m * 0.9));
      px[i + 2] = Math.round(255 * (1 - m * 0.35));
    } else if (mode === "plate-y") {
      px[i] = Math.round(255 * (1 - y * 0.02));
      px[i + 1] = Math.round(255 * (1 - y * 0.12));
      px[i + 2] = Math.round(255 * (1 - y * 0.94));
    } else if (mode === "plate-k") {
      const v = Math.round(255 * (1 - k));
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out.toDataURL("image/jpeg", 0.92);
}

export function convertCanvasToDeviceCmykBytes(
  canvas: HTMLCanvasElement,
  profileId: CmykProfileId,
  preservePureK = true
): Uint8Array {
  const profile = getCmykProfile(profileId);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Uint8Array(canvas.width * canvas.height * 4);

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const cmykBytes = new Uint8Array(canvas.width * canvas.height * 4);

  for (let i = 0; i < imgData.length; i += 4) {
    const [c, m, y, k] = rgbToCmykPixel(
      imgData[i],
      imgData[i + 1],
      imgData[i + 2],
      profile,
      preservePureK
    );
    cmykBytes[i] = Math.round(c * 255);
    cmykBytes[i + 1] = Math.round(m * 255);
    cmykBytes[i + 2] = Math.round(y * 255);
    cmykBytes[i + 3] = Math.round(k * 255);
  }
  return cmykBytes;
}

export function convertCanvasToDeviceGrayBytes(
  canvas: HTMLCanvasElement,
  snapDarkTextToPureBlack = true
): Uint8Array {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Uint8Array(canvas.width * canvas.height);

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const grayBytes = new Uint8Array(canvas.width * canvas.height);

  for (let p = 0, i = 0; i < imgData.length; p++, i += 4) {
    let lum = Math.round(
      0.2126 * imgData[i] + 0.7152 * imgData[i + 1] + 0.0722 * imgData[i + 2]
    );
    if (snapDarkTextToPureBlack && lum < 28) {
      lum = 0;
    } else if (lum > 249) {
      lum = 255;
    }
    grayBytes[p] = lum;
  }
  return grayBytes;
}

export async function loadDataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode preview image."));
    el.src = dataUrl;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  return canvas;
}
