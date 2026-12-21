"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
import { validatePrintConfiguration } from "@/lib/print-validator";
import { AutoFixResult, buildTextReportBlob, runAutoFix } from "@/lib/auto-fix-engine";
import {
  generateSampleCollegeReportPdf,
  generateSamplePhotoLabImage,
} from "@/lib/sample-generator";
import {
  consumeCheckAndReward,
  getDefaultUsageState,
  getRemainingChecks,
  grantAdRewardCredit,
  GREEN_COIN_UNLOCK_COST,
  GREEN_COINS_PER_CHECK,
  loadUsageState,
  PlanTier,
  saveUsageState,
  spendGreenCoinsForCredit,
  UsageState,
} from "@/lib/usage-store";
import {
  EcoWalletDialog,
  PricingDialog,
  UnlockCreditDialog,
} from "@/components/monetization-dialogs";
import { CookieConsent } from "@/components/cookie-consent";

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
  signInDemo: (email: string) => void;
  signOutDemo: () => void;
  openUnlockModal: () => void;
  openEcoModal: () => void;
  openPricingModal: () => void;
  openCookieModal: () => void;
  setPlanTierPreview: (tier: PlanTier) => void;
  consumeToolQuota: (sheetsAtRisk?: number) => boolean;
}

const PrepressContext = createContext<PrepressContextValue | null>(null);

export function PrepressProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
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
  const usageRef = useRef<UsageState>(usage);
  useEffect(() => {
    usageRef.current = usage;
  }, [usage]);
  const [hydrated, setHydrated] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [ecoOpen, setEcoOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [cookieOpen, setCookieOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    setUsage(loadUsageState());
    setHydrated(true);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const remainingChecks = getRemainingChecks(usage);

  const pushHistory = useCallback(
    (snap: HistorySnapshot, force = false) => {
      const now = Date.now();
      if (!force && now - lastHistoryPushRef.current < 450) return;
      lastHistoryPushRef.current = now;
      setHistoryPast((prev) => [...prev.slice(-24), snap]);
    },
    []
  );

  const runAnalysisForFile = useCallback(
    async (
      file: File,
      nextSettings: PrintSettings,
      consumeQuota: boolean,
      redirectToStudio = false
    ) => {
      setErrorMsg(null);
      setFixResult(null);

      if (consumeQuota && remainingChecks <= 0) {
        setUnlockOpen(true);
        return;
      }

      setIsAnalyzing(true);
      if (redirectToStudio) {
        router.push("/studio");
      }

      const seq = ++analysisSeqRef.current;
      try {
        const result = await analyzeFile(file, nextSettings);
        if (seq !== analysisSeqRef.current) return;
        setActiveFile(file);
        setReport(result);

        if (consumeQuota) {
          setUsage((prev) =>
            consumeCheckAndReward(prev, {
              sheetsAtRisk: result.ecoImpact.sheetsAtRisk,
              greenCoinsReward: GREEN_COINS_PER_CHECK,
            })
          );
          showToast(
            `Inspection finished. Earned +${GREEN_COINS_PER_CHECK} Green Coins.`
          );
        }
      } catch (err) {
        if (seq !== analysisSeqRef.current) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Could not inspect this file locally."
        );
      } finally {
        if (seq === analysisSeqRef.current) setIsAnalyzing(false);
      }
    },
    [remainingChecks, router, showToast]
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
        if (currentSet.has(pageNumber)) {
          currentSet.delete(pageNumber);
        } else {
          currentSet.add(pageNumber);
        }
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
      if (preset === "all") {
        setSelectedFixPages("all");
      } else if (preset === "none") {
        setSelectedFixPages([]);
      } else {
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
      setSettings(last.settings);
      setSelectedFixPages(last.selectedFixPages);
      setDeletedPages(last.deletedPages);
      setActivePresetId(last.activePresetId);
      setFixResult(null);
      if (activeFile) {
        void runAnalysisForFile(activeFile, last.settings, false, false);
      }
      showToast("Undid last change.");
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
    setSettings(base);
    if (activeFile) {
      void runAnalysisForFile(activeFile, base, false, false);
    }
    showToast("Reset studio controls to safe defaults.");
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
    async (file: File, redirectToStudio = true) => {
      const isImage =
        file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp)$/i.test(file.name);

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
            measurementUnit: settings.measurementUnit,
          }
        : {
            ...DEFAULT_PRINT_SETTINGS,
            mode: "document",
            orientation: detectedOrientation,
            paperSizeId: "a4",
            paperStockId: "80gsm",
            printerProfileId: "universal-safe",
            bindingId: "none",
            measurementUnit: settings.measurementUnit,
          };

      setSettings(nextSettings);
      setActivePresetId(null);
      setSelectedFixPages("all");
      setDeletedPages([]);
      setHistoryPast([]);
      setPreferredStudioTab("simulator");
      await runAnalysisForFile(file, nextSettings, true, redirectToStudio);
    },
    [settings.measurementUnit, runAnalysisForFile]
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
      setSettings(sampleSettings);
      setActivePresetId(null);
      setSelectedFixPages("all");
      setDeletedPages([]);
      setHistoryPast([]);
      setPreferredStudioTab(targetTab);
      if (redirectToStudio) router.push("/studio");
      setIsAnalyzing(true);
      try {
        const sampleFile = await generateSampleCollegeReportPdf();
        await runAnalysisForFile(sampleFile, sampleSettings, false, false);
        showToast("Loaded 6-page sample report (includes blank Page 5).");
      } finally {
        setIsAnalyzing(false);
      }
    },
    [router, runAnalysisForFile, showToast]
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
      setSettings(sampleSettings);
      setActivePresetId("photolab-4x6");
      setSelectedFixPages("all");
      setDeletedPages([]);
      setHistoryPast([]);
      setPreferredStudioTab(targetTab);
      if (redirectToStudio) router.push("/studio");
      setIsAnalyzing(true);
      try {
        const sampleFile = await generateSamplePhotoLabImage();
        await runAnalysisForFile(sampleFile, sampleSettings, false, false);
        showToast("Loaded 16:9 Photo Lab sample.");
      } finally {
        setIsAnalyzing(false);
      }
    },
    [router, runAnalysisForFile, showToast]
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

  const switchStudioMode = useCallback(
    (nextMode: PrintMode) => {
      if (settings.mode === nextMode && !activeFile) return;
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
              measurementUnit: settings.measurementUnit,
            }
          : {
              ...DEFAULT_PRINT_SETTINGS,
              mode: "document",
              paperSizeId: "a4",
              paperStockId: "80gsm",
              printerProfileId: "universal-safe",
              bindingId: "none",
              measurementUnit: settings.measurementUnit,
            };
      setSettings(nextSettings);
    },
    [activeFile, settings.measurementUnit, settings.mode]
  );

  const handleAutoFix = useCallback(
    async (passportSheetMode?: boolean) => {
      if (!activeFile || !report) return;
      const validation = validatePrintConfiguration(report, settings, deletedPages);
      if (validation.isExportBlocked) {
        showToast(
          validation.blockers[0]?.title ||
            "Resolve incompatible print settings before exporting."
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

        setUsage((prev) => {
          const updated = { ...prev, greenCoins: prev.greenCoins + GREEN_COINS_PER_CHECK };
          saveUsageState(updated);
          return updated;
        });
        showToast(`Downloaded ${fixed.fileName} (+${GREEN_COINS_PER_CHECK} Green Coins).`);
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
      setUsage((prev) => {
        const next = { ...prev, calibratedPxPerMm: pxPerMm };
        saveUsageState(next);
        return next;
      });
      showToast(`1:1 display scale locked (${pxPerMm.toFixed(2)} px/mm).`);
    },
    [showToast]
  );

  const signInDemo = useCallback(
    (email: string) => {
      setUsage((prev) => {
        const next = { ...prev, userEmail: email };
        saveUsageState(next);
        return next;
      });
      showToast(`Signed in as ${email}.`);
      router.push("/studio");
    },
    [router, showToast]
  );

  const signOutDemo = useCallback(() => {
    setUsage((prev) => {
      const next = { ...prev, userEmail: null };
      saveUsageState(next);
      return next;
    });
    showToast("Signed out cleanly.");
  }, [showToast]);

  const consumeToolQuota = useCallback(
    (sheetsAtRisk = 1): boolean => {
      const latest = loadUsageState();
      const rem = getRemainingChecks(latest);
      if (rem <= 0) {
        setUsage(latest);
        setUnlockOpen(true);
        return false;
      }
      const next = consumeCheckAndReward(latest, {
        sheetsAtRisk,
        greenCoinsReward: GREEN_COINS_PER_CHECK,
      });
      setUsage(next);
      showToast(
        `Check started (${getRemainingChecks(next)}/${next.dailyFreeLimit} left · +${GREEN_COINS_PER_CHECK} Green Coins).`
      );
      return true;
    },
    [showToast]
  );

  const setPlanTierPreview = useCallback(
    (tier: PlanTier) => {
      setUsage((prev) => {
        const next = { ...prev, planTier: tier };
        saveUsageState(next);
        return next;
      });
      showToast(
        tier === "free"
          ? "Switched to Starter plan."
          : `Activated ${tier === "printshop" ? "Business" : "Pro"} plan preview.`
      );
    },
    [showToast]
  );

  return (
    <PrepressContext.Provider
      value={{
        settings,
        activeFile,
        report,
        isAnalyzing,
        isFixing,
        fixResult,
        errorMsg,
        usage,
        hydrated,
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
        clearFixResult: () => setFixResult(null),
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
        signInDemo,
        signOutDemo,
        openUnlockModal: () => setUnlockOpen(true),
        openEcoModal: () => setEcoOpen(true),
        openPricingModal: () => setPricingOpen(true),
        openCookieModal: () => setCookieOpen(true),
        setPlanTierPreview,
        consumeToolQuota,
      }}
    >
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

      <UnlockCreditDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        usage={usage}
        onRedeemCoins={() => {
          const updated = spendGreenCoinsForCredit(usage);
          if (updated) {
            setUsage(updated);
            const rem = getRemainingChecks(updated);
            showToast(
              `Redeemed ${GREEN_COIN_UNLOCK_COST} Green Coins (+1 run · ${rem}/${updated.dailyFreeLimit}).`
            );
          }
        }}
        onCompleteAdReward={() => {
          const updated = grantAdRewardCredit(usage);
          if (updated) {
            setUsage(updated);
            const rem = getRemainingChecks(updated);
            showToast(`Sponsor spot finished (+1 run · ${rem}/${updated.dailyFreeLimit}).`);
          }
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
        onRedeemCoins={() => {
          const updated = spendGreenCoinsForCredit(usage);
          if (updated) {
            setUsage(updated);
            const rem = getRemainingChecks(updated);
            showToast(
              `Redeemed ${GREEN_COIN_UNLOCK_COST} Green Coins (+1 run · ${rem}/${updated.dailyFreeLimit}).`
            );
          }
        }}
      />

      <PricingDialog
        open={pricingOpen}
        onOpenChange={setPricingOpen}
        currentTier={usage.planTier}
        onSelectTierPreview={setPlanTierPreview}
      />
    </PrepressContext.Provider>
  );
}

export function usePrepress() {
  const ctx = useContext(PrepressContext);
  if (!ctx) throw new Error("usePrepress must be used inside PrepressProvider");
  return ctx;
}
