"use client";

let cachedFingerprint: string | null = null;

function getWebglSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return "no-webgl";
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    return `${vendor}|${renderer}|${maxTex}`;
  } catch {
    return "webgl-err";
  }
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 48;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "no-2d";
    ctx.textBaseline = "top";
    ctx.font = "15px 'Arial', sans-serif";
    ctx.fillStyle = "#f7faf5";
    ctx.fillRect(0, 0, 240, 48);
    ctx.fillStyle = "#16a34a";
    ctx.fillText("Prepress-FP-v1:1234567890", 6, 6);
    ctx.fillStyle = "rgba(234,88,12,0.75)";
    ctx.fillText("tryprepress.xyz", 12, 24);
    ctx.beginPath();
    ctx.arc(200, 24, 14, 0, Math.PI * 2);
    ctx.strokeStyle = "#1d352a";
    ctx.stroke();
    return canvas.toDataURL().slice(-96);
  } catch {
    return "canvas-err";
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function syncTimezoneCookie(): string {
  const tz = getBrowserTimeZone();
  if (typeof document !== "undefined") {
    document.cookie = `pp_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; SameSite=Lax`;
  }
  return tz;
}

export async function getDeviceFingerprint(): Promise<string> {
  if (cachedFingerprint) return cachedFingerprint;
  if (typeof window === "undefined") return "ssr";

  const nav = navigator as Navigator & { deviceMemory?: number };
  const tz = getBrowserTimeZone();
  const signals = [
    screen.width,
    screen.height,
    screen.colorDepth,
    Math.round((window.devicePixelRatio || 1) * 100),
    nav.hardwareConcurrency || 0,
    nav.deviceMemory || 0,
    nav.maxTouchPoints || 0,
    nav.platform || "",
    nav.language || "",
    tz,
    getWebglSignature(),
    getCanvasSignature(),
  ].join("||");

  cachedFingerprint = await sha256Hex(signals);
  return cachedFingerprint;
}

export function getDeviceSignalSummary(): string {
  if (typeof window === "undefined") return "server";
  const nav = navigator as Navigator & { deviceMemory?: number };
  return `${screen.width}x${screen.height}|c${nav.hardwareConcurrency || 0}|m${nav.deviceMemory || 0}|p${nav.platform || ""}`;
}
