"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  DEFAULT_PRINT_SETTINGS,
  getBindingSpec,
  PrintMode,
  PrintSettings,
  UseCasePreset,
} from "@/lib/print-standards";
import {
  analyzeFile,
  PreflightReport,
  probeDocumentOrientation,
} from "@/lib/preflight-engine";
import { detectFileKind } from "@/lib/pdfjs-loader";
import { validatePrintConfiguration } from "@/lib/print-validator";
import { AutoFixResult, buildTextReportBlob, runAutoFix } from "@/lib/auto-fix-engine";
import {
  generateSampleCollegeReportPdf,
  generateSamplePhotoLabImage,
} from "@/lib/sample-generator";
import {
  applyServerQuotaToUsage,
  getDefaultUsageState,
  getRemainingChecks,
  GREEN_COIN_UNLOCK_COST,
  loadCalibrationPxPerMm,
  saveCalibrationPxPerMm,
  UsageState,
} from "@/lib/usage-store";
import {
  getBrowserTimeZone,
  getDeviceFingerprint,
  getDeviceSignalSummary,
  syncTimezoneCookie,
} from "@/lib/device-fingerprint";
import {
  EcoWalletDialog,
  PricingDialog,
  UnlockCreditDialog,
} from "@/components/monetization-dialogs";
import { CookieConsent } from "@/components/cookie-consent";
import { MaintenanceGate } from "@/components/maintenance-gate";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "@/lib/site-settings-types";

export type StudioViewTab = "simulator" | "book" | "desk" | "ruler" | "camera";

const ANALYSIS_KEYS: (keyof PrintSettings)[] = [
  "mode",
  "paperSizeId",
  "paperStockId",
  "orientation",
  "printerProfileId",
  "customMarginsMm",
  "scaleMode",
  "colorMode",
  "includeBleedMarks",
  "bindingId",
  "bindingSide",
  "bindingMarginMm",
  "spiralHoleDistMm",
  "spiralHoleSizeMm",
  "duplexMode",
  "photoFitMode",
  "photoTargetDpi",
  "passportSheetId",
];

interface HistorySnapshot {
  settings: PrintSettings;
  selectedFixPages: number[] | "all";
  deletedPages: number[];
  activePresetId: string | null;
}

interface PrepressContextValue {
  settings: PrintSettings;
  activeFile: File | null;
  report: PreflightReport | null;
  isAnalyzing: boolean;
  isFixing: boolean;
  fixResult: AutoFixResult | null;
  errorMsg: string | null;
  usage: UsageState;
  hydrated: boolean;
  siteSettings: SiteSettings;
  settingsLoaded: boolean;
  refreshSiteSettings: () => Promise<void>;
  remainingChecks: number;
  activePresetId: string | null;
  preferredStudioTab: StudioViewTab;
  setPreferredStudioTab: (tab: StudioViewTab) => void;
  selectedFixPages: number[] | "all";
  toggleFixPage: (pageNumber: number) => void;
  selectFixPreset: (preset: "all" | "flagged" | "none") => void;
  deletedPages: number[];
  toggleDeletePage: (pageNumber: number) => void;
  restoreAllDeletedPages: () => void;
  canUndo: boolean;
  undo: () => void;
  clearFixResult: () => void;
  toastMsg: string | null;
  showToast: (msg: string) => void;
  updateSettings: (patch: Partial<PrintSettings>) => void;
  updateOverlays: (patch: Partial<PrintSettings["overlays"]>) => void;
  switchStudioMode: (nextMode: PrintMode) => void;
  resetSettings: () => void;
  applyPreset: (preset: UseCasePreset) => void;
  handleFileIncoming: (file: File, redirectToStudio?: boolean) => Promise<void>;
  loadSampleReport: (redirectToStudio?: boolean, targetTab?: StudioViewTab) => Promise<void>;
  loadSamplePhoto: (redirectToStudio?: boolean, targetTab?: StudioViewTab) => Promise<void>;
  clearFile: () => void;
  handleAutoFix: (passportSheetMode?: boolean) => Promise<void>;
  handleDownloadTextReport: () => void;
  saveCalibration: (pxPerMm: number) => void;
  refreshServerUsage: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  redeemGreenCoins: () => Promise<boolean>;
  openUnlockModal: () => void;
  openEcoModal: () => void;
  openPricingModal: () => void;
  openCookieModal: () => void;
  consumeToolQuota: (
    toolSlug: string,
    fileKind?: string,
    isSample?: boolean
  ) => Promise<{ allowed: boolean; locked?: boolean }>;
}

const PrepressContext = createContext<PrepressContextValue | null>(null);

export function PrepressProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);
  const settingsRef = useRef<PrintSettings>(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [report, setReport] = useState<PreflightReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [fixResult, setFixResult] = useState<AutoFixResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [preferredStudioTab, setPreferredStudioTab] = useState<StudioViewTab>("simulator");
  const [selectedFixPages, setSelectedFixPages] = useState<number[] | "all">("all");
  const [deletedPages, setDeletedPages] = useState<number[]>([]);
  const [historyPast, setHistoryPast] = useState<HistorySnapshot[]>([]);
  const lastHistoryPushRef = useRef<number>(0);
  const analysisSeqRef = useRef<number>(0);

  const [usage, setUsage] = useState<UsageState>(getDefaultUsageState);
  const [hydrated, setHydrated] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [ecoOpen, setEcoOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [cookieOpen, setCookieOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3800);
  }, []);

  const refreshServerUsage = useCallback(async () => {
    if (
      typeof navigator !== "undefined" &&
      /Googlebot|Google-InspectionTool|AdsBot-Google|bingbot|Applebot|DuckDuckBot|Slurp|YandexBot/i.test(
        navigator.userAgent || ""
      )
    ) {
      setHydrated(true);
      return;
    }
    try {
      const tz = syncTimezoneCookie();
      const [deviceHash, deviceSignal] = await Promise.all([
        getDeviceFingerprint(),
        Promise.resolve(getDeviceSignalSummary()),
      ]);
      const res = await fetch("/api/quota/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceHash, deviceSignal, timezone: tz }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setUsage((prev) => ({
          ...applyServerQuotaToUsage(prev, data),
          calibratedPxPerMm: prev.calibratedPxPerMm ?? loadCalibrationPxPerMm(),
        }));
      }
    } catch {
      setUsage((prev) => ({
        ...prev,
        calibratedPxPerMm: prev.calibratedPxPerMm ?? loadCalibrationPxPerMm(),
      }));
    } finally {
      setHydrated(true);
    }
  }, []);

  const refreshSiteSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/site-settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSiteSettings(mergeSiteSettings(data.settings));
        }
      }
    } catch {
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshServerUsage();
    void refreshSiteSettings();
  }, [refreshServerUsage, refreshSiteSettings]);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (
      typeof navigator !== "undefined" &&
      /Googlebot|Google-InspectionTool|AdsBot-Google|bingbot|Applebot|DuckDuckBot|Slurp|YandexBot/i.test(
        navigator.userAgent || ""
      )
    ) {
      return;
    }
    let active = true;
    (async () => {
      try {
        const tz = syncTimezoneCookie();
        const deviceHash = await getDeviceFingerprint();
        if (!active) return;
        await fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: pathname,
            referrer: typeof document !== "undefined" ? document.referrer : "",
            deviceHash,
            timezone: tz,
          }),
        });
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [pathname]);

  const remainingChecks = getRemainingChecks(usage);

  const pushHistory = useCallback((snap: HistorySnapshot, force = false) => {
    const now = Date.now();
    if (!force && now - lastHistoryPushRef.current < 450) return;
    lastHistoryPushRef.current = now;
    setHistoryPast((prev) => [...prev.slice(-24), snap]);
  }, []);

  const consumeServerCheck = useCallback(
    async (
      toolSlug: string,
      fileKind?: string,
      isSample = false
    ): Promise<{ allowed: boolean; locked?: boolean; coinsEarned?: number }> => {
      try {
        const tz = getBrowserTimeZone();
        const deviceHash = await getDeviceFingerprint();
        const deviceSignal = getDeviceSignalSummary();
        const res = await fetch("/api/quota/consume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceHash,
            deviceSignal,
            timezone: tz,
            toolSlug,
            fileKind,
            isSample,
            path: pathname,
          }),
        });
        const data = await res.json();
        if (data.status) {
          setUsage((prev) => applyServerQuotaToUsage(prev, data.status));
        }
        if (res.status === 403 || data.locked) {
          setPricingOpen(true);
          showToast(data.error || "Upgrade to Pro or Business to unlock this tool.");
          return { allowed: false, locked: true };
        }
        if (res.status === 429 || !data.allowed) {
          setUnlockOpen(true);
          showToast("Check allowance reached. Redeem Green Coins or upgrade to continue.");
          return { allowed: false };
        }
        return {
          allowed: true,
          coinsEarned: typeof data.coinsEarned === "number" ? data.coinsEarned : isSample ? 0 : 3,
        };
      } catch {
        const msg = "Could not verify check allowance right now. Please check your connection and try again.";
        setErrorMsg(msg);
        showToast(msg);
        return { allowed: false };
      }
    },
    [pathname, showToast]
  );

  const runAnalysisForFile = useCallback(
    async (
      file: File,
      nextSettings: PrintSettings,
      consumeQuota: boolean,
      redirectToStudio = false,
      isSample = false
    ): Promise<boolean> => {
      setErrorMsg(null);
      setFixResult(null);

      let coinsEarned = 0;
      if (consumeQuota) {
        const detected = await detectFileKind(file);
        const kind = detected === "docx" ? "docx" : detected === "image" ? "image" : "pdf";
        const check = await consumeServerCheck("studio", kind, isSample);
        if (!check.allowed) {
          setIsAnalyzing(false);
          return false;
        }
        coinsEarned = check.coinsEarned ?? (isSample ? 0 : 3);
      }

      setIsAnalyzing(true);
      if (redirectToStudio) {
        router.push("/studio");
      }

      const seq = ++analysisSeqRef.current;
      try {
        const result = await analyzeFile(file, nextSettings);
        if (seq !== analysisSeqRef.current) return false;
        setActiveFile(file);
        setReport(result);

        if (consumeQuota) {
          if (isSample) {
            showToast("Sample loaded (1 check used · samples do not earn Green Coins).");
          } else if (coinsEarned > 0) {
            showToast(`Verification complete. Earned +${coinsEarned} Green Coins.`);
          } else {
            showToast("Verification complete.");
          }
        }
        return true;
      } catch (err) {
        if (seq !== analysisSeqRef.current) return false;
        const msg =
          err instanceof Error ? err.message : "Could not inspect this file locally.";
        setErrorMsg(msg);
        showToast(msg);
        return false;
      } finally {
        if (seq === analysisSeqRef.current) setIsAnalyzing(false);
      }
    },
    [consumeServerCheck, router, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<PrintSettings>) => {
      const needsReanalysis = ANALYSIS_KEYS.some((k) => patch[k] !== undefined);
      const prev = settingsRef.current;
      pushHistory({ settings: prev, selectedFixPages, deletedPages, activePresetId });
      const merged: PrintSettings = { ...prev, ...patch };
      if (patch.duplexMode !== undefined) {
        merged.duplex = patch.duplexMode !== "single";
      }
      if (patch.colorMode !== undefined) {
        merged.grayscalePreview = patch.colorMode === "bw";
        if (patch.costConfig === undefined) {
          merged.costConfig = {
            ...merged.costConfig,
            colorMixMode: patch.colorMode === "bw" ? "all-bw" : "all-color",
          };
        }
      }
      if (patch.bindingId !== undefined && patch.bindingMarginMm === undefined) {
        const bSpec = getBindingSpec(patch.bindingId);
        merged.bindingMarginMm = bSpec.gutterMm || 15;
      }
      settingsRef.current = merged;
      setSettings(merged);
      if (activeFile && needsReanalysis) {
        void runAnalysisForFile(activeFile, merged, false, false);
      }
    },
    [activeFile, activePresetId, deletedPages, pushHistory, runAnalysisForFile, selectedFixPages]
  );

  const updateOverlays = useCallback((patch: Partial<PrintSettings["overlays"]>) => {
    setSettings((prev) => ({
      ...prev,
      overlays: { ...prev.overlays, ...patch },
    }));
  }, []);

  const toggleFixPage = useCallback(
    (pageNumber: number) => {
      if (!report) return;
      pushHistory({ settings, selectedFixPages, deletedPages, activePresetId }, true);
      setSelectedFixPages((prev) => {
        const allNums = Array.from({ length: report.totalPages }, (_, i) => i + 1);
        const currentSet = new Set(prev === "all" ? allNums : prev);
        if (currentSet.has(pageNumber)) currentSet.delete(pageNumber);
        else currentSet.add(pageNumber);
        const sorted = Array.from(currentSet).sort((a, b) => a - b);
        return sorted.length === report.totalPages ? "all" : sorted;
      });
    },
    [activePresetId, deletedPages, pushHistory, report, selectedFixPages, settings]
  );

  const toggleDeletePage = useCallback(
    (pageNumber: number) => {
      if (!report) return;
      if (!deletedPages.includes(pageNumber) && report.totalPages - deletedPages.length <= 1) {
        showToast("At least 1 page must remain in your document.");
        return;
      }
      pushHistory({ settings, selectedFixPages, deletedPages, activePresetId }, true);
      setDeletedPages((prev) => {
        const exists = prev.includes(pageNumber);
        const next = exists
          ? prev.filter((p) => p !== pageNumber)
          : [...prev, pageNumber].sort((a, b) => a - b);
        showToast(exists ? `Restored page ${pageNumber}.` : `Marked page ${pageNumber} for deletion.`);
        return next;
      });
    },
    [activePresetId, deletedPages, pushHistory, report, selectedFixPages, settings, showToast]
  );

  const restoreAllDeletedPages = useCallback(() => {
    if (deletedPages.length === 0) return;
    pushHistory({ settings, selectedFixPages, deletedPages, activePresetId }, true);
    setDeletedPages([]);
    showToast("Restored all deleted pages.");
  }, [activePresetId, deletedPages, pushHistory, selectedFixPages, settings, showToast]);

  const selectFixPreset = useCallback(
    (preset: "all" | "flagged" | "none") => {
      if (!report) return;
      pushHistory({ settings, selectedFixPages, deletedPages, activePresetId }, true);
      if (preset === "all") setSelectedFixPages("all");
      else if (preset === "none") setSelectedFixPages([]);
      else {
        const flagged = report.pages
          .filter((p) => p.hits.length > 0 && !p.isBlank)
          .map((p) => p.pageNumber);
        setSelectedFixPages(flagged);
      }
    },
    [activePresetId, deletedPages, pushHistory, report, selectedFixPages, settings]
  );

  const undo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      settingsRef.current = last.settings;
      setSettings(last.settings);
      setSelectedFixPages(last.selectedFixPages);
      setDeletedPages(last.deletedPages);
      setActivePresetId(last.activePresetId);
      setFixResult(null);
      if (activeFile) {
        void runAnalysisForFile(activeFile, last.settings, false, false);
      }
      showToast("Reverted last change.");
      return prev.slice(0, -1);
    });
  }, [activeFile, runAnalysisForFile, showToast]);

  const resetSettings = useCallback(() => {
    pushHistory({ settings, selectedFixPages, deletedPages, activePresetId }, true);
    setActivePresetId(null);
    setSelectedFixPages("all");
    setDeletedPages([]);
    setFixResult(null);
    const isPhoto = report?.fileKind === "image" && settings.mode === "photo";
    const base: PrintSettings = isPhoto
      ? {
          ...DEFAULT_PRINT_SETTINGS,
          mode: "photo",
          paperSizeId: "photo-4x6",
          paperStockId: "260gsm",
          printerProfileId: "photo-minilab",
          bindingId: "none",
        }
      : {
          ...DEFAULT_PRINT_SETTINGS,
          mode: "document",
        };
    settingsRef.current = base;
    setSettings(base);
    if (activeFile) {
      void runAnalysisForFile(activeFile, base, false, false);
    }
    showToast("Reset studio controls to defaults.");
  }, [activeFile, activePresetId, deletedPages, pushHistory, report, runAnalysisForFile, selectedFixPages, settings, showToast]);

  const applyPreset = useCallback(
    (preset: UseCasePreset) => {
      setActivePresetId(preset.id);
      updateSettings(preset.patch);
      showToast(`${preset.label} preset applied.`);
    },
    [updateSettings, showToast]
  );

  const handleFileIncoming = useCallback(
    async (rawFile: File, redirectToStudio = true) => {
      setErrorMsg(null);
      setIsAnalyzing(true);
      try {
        const clonedBytes = await rawFile.arrayBuffer();
        const file = new File([clonedBytes], rawFile.name || "document", {
          type: rawFile.type || "",
          lastModified: rawFile.lastModified || Date.now(),
        });

        const detectedKind = await detectFileKind(file);
        if (detectedKind === "unknown") {
          const msg =
            "Unsupported file format. Please choose a PDF, Word (.docx), or Photo (JPG, PNG, WebP).";
          setErrorMsg(msg);
          showToast(msg);
          setIsAnalyzing(false);
          return;
        }

        const isImage = detectedKind === "image";
        let detectedOrientation: "portrait" | "landscape" = "portrait";
        if (isImage && typeof window !== "undefined") {
          try {
            const probeUrl = URL.createObjectURL(file);
            detectedOrientation = await new Promise<"portrait" | "landscape">((resolve) => {
              const img = new Image();
              img.onload = () => {
                URL.revokeObjectURL(probeUrl);
                resolve(img.naturalWidth > img.naturalHeight ? "landscape" : "portrait");
              };
              img.onerror = () => {
                URL.revokeObjectURL(probeUrl);
                resolve("portrait");
              };
              img.src = probeUrl;
            });
          } catch {
            detectedOrientation = "portrait";
          }
        } else if (!isImage && typeof window !== "undefined") {
          try {
            detectedOrientation = await probeDocumentOrientation(file);
          } catch {
            detectedOrientation = "portrait";
          }
        }

        const nextSettings: PrintSettings = isImage
          ? {
              ...DEFAULT_PRINT_SETTINGS,
              mode: "photo",
              orientation: detectedOrientation,
              paperSizeId: "photo-4x6",
              paperStockId: "260gsm",
              printerProfileId: "photo-minilab",
              bindingId: "none",
              measurementUnit: settingsRef.current.measurementUnit,
            }
          : {
              ...DEFAULT_PRINT_SETTINGS,
              mode: "document",
              orientation: detectedOrientation,
              paperSizeId: "a4",
              paperStockId: "80gsm",
              printerProfileId: "universal-safe",
              bindingId: "none",
              measurementUnit: settingsRef.current.measurementUnit,
            };

        settingsRef.current = nextSettings;
        setSettings(nextSettings);
        setActivePresetId(null);
        setSelectedFixPages("all");
        setDeletedPages([]);
        setHistoryPast([]);
        setPreferredStudioTab("simulator");
        await runAnalysisForFile(file, nextSettings, true, redirectToStudio, false);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Could not read the selected file.";
        setErrorMsg(msg);
        showToast(msg);
        setIsAnalyzing(false);
      }
    },
    [runAnalysisForFile, showToast]
  );

  const loadSampleReport = useCallback(
    async (redirectToStudio = true, targetTab: StudioViewTab = "simulator") => {
      const sampleSettings: PrintSettings = {
        ...DEFAULT_PRINT_SETTINGS,
        mode: "document",
        paperSizeId: "a4",
        printerProfileId: "universal-safe",
        bindingId: "none",
      };
      setIsAnalyzing(true);
      try {
        const sampleFile = await generateSampleCollegeReportPdf();
        settingsRef.current = sampleSettings;
        setSettings(sampleSettings);
        setActivePresetId(null);
        setSelectedFixPages("all");
        setDeletedPages([]);
        setHistoryPast([]);
        setPreferredStudioTab(targetTab);
        await runAnalysisForFile(sampleFile, sampleSettings, true, redirectToStudio, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not load sample report.";
        setErrorMsg(msg);
        showToast(msg);
        setIsAnalyzing(false);
      }
    },
    [runAnalysisForFile, showToast]
  );

  const loadSamplePhoto = useCallback(
    async (redirectToStudio = true, targetTab: StudioViewTab = "simulator") => {
      const sampleSettings: PrintSettings = {
        ...DEFAULT_PRINT_SETTINGS,
        mode: "photo",
        orientation: "landscape",
        paperSizeId: "photo-4x6",
        paperStockId: "260gsm",
        printerProfileId: "photo-minilab",
        bindingId: "none",
        photoFitMode: "fill-crop",
      };
      setIsAnalyzing(true);
      try {
        const sampleFile = await generateSamplePhotoLabImage();
        settingsRef.current = sampleSettings;
        setSettings(sampleSettings);
        setActivePresetId("photolab-4x6");
        setSelectedFixPages("all");
        setDeletedPages([]);
        setHistoryPast([]);
        setPreferredStudioTab(targetTab);
        await runAnalysisForFile(sampleFile, sampleSettings, true, redirectToStudio, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not load photo sample.";
        setErrorMsg(msg);
        showToast(msg);
        setIsAnalyzing(false);
      }
    },
    [runAnalysisForFile, showToast]
  );

  const clearFile = useCallback(() => {
    setActiveFile(null);
    setReport(null);
    setFixResult(null);
    setErrorMsg(null);
    setActivePresetId(null);
    setSelectedFixPages("all");
    setDeletedPages([]);
    setHistoryPast([]);
  }, []);

  const switchStudioMode = useCallback((nextMode: PrintMode) => {
    if (settingsRef.current.mode === nextMode && !activeFile) return;
    analysisSeqRef.current++;
    setIsAnalyzing(false);
    setActiveFile(null);
    setReport(null);
    setFixResult(null);
    setErrorMsg(null);
    setActivePresetId(null);
    setSelectedFixPages("all");
    setDeletedPages([]);
    setHistoryPast([]);
    setPreferredStudioTab("simulator");

    const nextSettings: PrintSettings =
      nextMode === "photo"
        ? {
            ...DEFAULT_PRINT_SETTINGS,
            mode: "photo",
            paperSizeId: "photo-4x6",
            paperStockId: "260gsm",
            printerProfileId: "photo-minilab",
            bindingId: "none",
            measurementUnit: settingsRef.current.measurementUnit,
          }
        : {
            ...DEFAULT_PRINT_SETTINGS,
            mode: "document",
            paperSizeId: "a4",
            paperStockId: "80gsm",
            printerProfileId: "universal-safe",
            bindingId: "none",
            measurementUnit: settingsRef.current.measurementUnit,
          };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
  }, [activeFile]);

  const handleAutoFix = useCallback(
    async (passportSheetMode?: boolean) => {
      if (!activeFile || !report) return;
      const validation = validatePrintConfiguration(report, settings, deletedPages);
      if (validation.isExportBlocked) {
        showToast(
          validation.blockers[0]?.title || "Resolve incompatible print settings before exporting."
        );
        return;
      }
      if (
        (report.fileKind === "pdf" || report.fileKind === "docx") &&
        selectedFixPages !== "all" &&
        selectedFixPages.length === 0
      ) {
        showToast("Select at least one page to Auto-Fix.");
        return;
      }
      setIsFixing(true);
      try {
        const fixed = await runAutoFix(activeFile, report, settings, {
          passportSheetMode,
          selectedFixPages,
          deletedPages,
        });
        setFixResult(fixed);
        const url = URL.createObjectURL(fixed.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fixed.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast(`Downloaded ${fixed.fileName}.`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Auto-Fix failed on this file.");
      } finally {
        setIsFixing(false);
      }
    },
    [activeFile, deletedPages, report, selectedFixPages, settings, showToast]
  );

  const handleDownloadTextReport = useCallback(() => {
    if (!report) return;
    const blob = buildTextReportBlob(report, settings);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${report.fileName.replace(/\.[^.]+$/, "")}_Prepress_Report.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast("Downloaded plain-text print report.");
  }, [report, settings, showToast]);

  const saveCalibration = useCallback(
    (pxPerMm: number) => {
      saveCalibrationPxPerMm(pxPerMm);
      setUsage((prev) => ({ ...prev, calibratedPxPerMm: pxPerMm }));
      showToast(`1:1 display scale locked (${pxPerMm.toFixed(2)} px/mm).`);
    },
    [showToast]
  );

  const signOutAccount = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    await refreshServerUsage();
    showToast("Signed out of your workspace.");
    router.push("/");
  }, [refreshServerUsage, router, showToast]);

  const redeemGreenCoins = useCallback(async (): Promise<boolean> => {
    try {
      const tz = getBrowserTimeZone();
      const deviceHash = await getDeviceFingerprint();
      const deviceSignal = getDeviceSignalSummary();
      const res = await fetch("/api/quota/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceHash, deviceSignal, timezone: tz }),
      });
      const data = await res.json();
      if (data.status) {
        setUsage((prev) => applyServerQuotaToUsage(prev, data.status));
      }
      if (!res.ok || !data.ok) {
        showToast(data.error || "Could not redeem Green Coins.");
        return false;
      }
      showToast(`Redeemed ${GREEN_COIN_UNLOCK_COST} Green Coins for +1 preflight check.`);
      return true;
    } catch {
      showToast("Unable to connect right now.");
      return false;
    }
  }, [showToast]);

  const consumeToolQuota = useCallback(
    async (
      toolSlug: string,
      fileKind?: string,
      isSample = false
    ): Promise<{ allowed: boolean; locked?: boolean }> => {
      const res = await consumeServerCheck(toolSlug, fileKind, isSample);
      if (res.allowed) {
        if (isSample) {
          showToast("Sample loaded (1 check used · samples do not earn Green Coins).");
        } else if ((res.coinsEarned ?? 0) > 0) {
          showToast(`Verification started. Earned +${res.coinsEarned} Green Coins.`);
        } else {
          showToast("Verification started.");
        }
      }
      return { allowed: res.allowed, locked: res.locked };
    },
    [consumeServerCheck, showToast]
  );

  const clearFixResult = useCallback(() => setFixResult(null), []);
  const openUnlockModal = useCallback(() => setUnlockOpen(true), []);
  const openEcoModal = useCallback(() => setEcoOpen(true), []);
  const openPricingModal = useCallback(() => setPricingOpen(true), []);
  const openCookieModal = useCallback(() => setCookieOpen(true), []);

  const contextValue = useMemo<PrepressContextValue>(
    () => ({
      settings,
      activeFile,
      report,
      isAnalyzing,
      isFixing,
      fixResult,
      errorMsg,
      usage,
      hydrated,
      siteSettings,
      settingsLoaded,
      refreshSiteSettings,
      remainingChecks,
      activePresetId,
      preferredStudioTab,
      setPreferredStudioTab,
      selectedFixPages,
      toggleFixPage,
      selectFixPreset,
      deletedPages,
      toggleDeletePage,
      restoreAllDeletedPages,
      canUndo: historyPast.length > 0,
      undo,
      clearFixResult,
      toastMsg,
      showToast,
      updateSettings,
      updateOverlays,
      switchStudioMode,
      resetSettings,
      applyPreset,
      handleFileIncoming,
      loadSampleReport,
      loadSamplePhoto,
      clearFile,
      handleAutoFix,
      handleDownloadTextReport,
      saveCalibration,
      refreshServerUsage,
      signOutAccount,
      redeemGreenCoins,
      openUnlockModal,
      openEcoModal,
      openPricingModal,
      openCookieModal,
      consumeToolQuota,
    }),
    [
      settings,
      activeFile,
      report,
      isAnalyzing,
      isFixing,
      fixResult,
      errorMsg,
      usage,
      hydrated,
      siteSettings,
      settingsLoaded,
      refreshSiteSettings,
      remainingChecks,
      activePresetId,
      preferredStudioTab,
      selectedFixPages,
      toggleFixPage,
      selectFixPreset,
      deletedPages,
      toggleDeletePage,
      restoreAllDeletedPages,
      historyPast.length,
      undo,
      clearFixResult,
      toastMsg,
      showToast,
      updateSettings,
      updateOverlays,
      switchStudioMode,
      resetSettings,
      applyPreset,
      handleFileIncoming,
      loadSampleReport,
      loadSamplePhoto,
      clearFile,
      handleAutoFix,
      handleDownloadTextReport,
      saveCalibration,
      refreshServerUsage,
      signOutAccount,
      redeemGreenCoins,
      openUnlockModal,
      openEcoModal,
      openPricingModal,
      openCookieModal,
      consumeToolQuota,
    ]
  );

  return (
    <PrepressContext.Provider value={contextValue}>
      {children}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-full bg-white text-[#1d352a] px-4 py-2.5 text-sm font-semibold shadow-xl border border-[#bbf7d0] flex items-center gap-2.5 max-w-md"
        >
          <span className="size-2.5 rounded-full bg-[#16a34a] shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}

      <CookieConsent manageOpen={cookieOpen} onManageOpenChange={setCookieOpen} />

      <MaintenanceGate
        maintenance={siteSettings.maintenance}
        supportEmail={siteSettings.site.supportEmail}
      />

      <UnlockCreditDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        usage={usage}
        onRedeemCoins={async () => {
          await redeemGreenCoins();
        }}
        onOpenPricing={() => {
          setUnlockOpen(false);
          router.push("/pricing");
        }}
      />

      <EcoWalletDialog
        open={ecoOpen}
        onOpenChange={setEcoOpen}
        usage={usage}
        onRedeemCoins={async () => {
          await redeemGreenCoins();
        }}
      />

      <PricingDialog
        open={pricingOpen}
        onOpenChange={setPricingOpen}
        currentTier={usage.planTier}
        pricingCurrency={usage.pricingCurrency}
      />
    </PrepressContext.Provider>
  );
}

export function usePrepress() {
  const ctx = useContext(PrepressContext);
  if (!ctx) throw new Error("usePrepress must be used inside PrepressProvider");
  return ctx;
}
