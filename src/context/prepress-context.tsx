"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_PRINT_SETTINGS,
  getBindingSpec,
  PrintSettings,
  UseCasePreset,
} from "@/lib/print-standards";
import { analyzeFile, PreflightReport } from "@/lib/preflight-engine";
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
  toastMsg: string | null;
  showToast: (msg: string) => void;
  updateSettings: (patch: Partial<PrintSettings>) => void;
  updateOverlays: (patch: Partial<PrintSettings["overlays"]>) => void;
  applyPreset: (preset: UseCasePreset) => void;
  handleFileIncoming: (file: File, redirectToStudio?: boolean) => Promise<void>;
  loadSampleReport: (redirectToStudio?: boolean) => Promise<void>;
  loadSamplePhoto: (redirectToStudio?: boolean) => Promise<void>;
  clearFile: () => void;
  handleAutoFix: (passportSheetMode?: boolean) => Promise<void>;
  handleDownloadTextReport: () => void;
  saveCalibration: (pxPerMm: number) => void;
  openUnlockModal: () => void;
  openEcoModal: () => void;
  openPricingModal: () => void;
  setPlanTierPreview: (tier: PlanTier) => void;
}

const PrepressContext = createContext<PrepressContextValue | null>(null);

export function PrepressProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [report, setReport] = useState<PreflightReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [fixResult, setFixResult] = useState<AutoFixResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const [usage, setUsage] = useState<UsageState>(getDefaultUsageState);
  const [hydrated, setHydrated] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [ecoOpen, setEcoOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    setUsage(loadUsageState());
    setHydrated(true);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3800);
  }, []);

  const remainingChecks = getRemainingChecks(usage);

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

      try {
        const result = await analyzeFile(file, nextSettings);
        setActiveFile(file);
        setReport(result);

        if (consumeQuota) {
          setUsage((prev) => consumeCheckAndReward(prev, result.ecoImpact));
          showToast(
            `Inspection complete. +${result.ecoImpact.greenCoinsReward} Green Coins added to your jar.`
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not inspect this file locally."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [remainingChecks, router, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<PrintSettings>) => {
      setSettings((prev) => {
        const merged: PrintSettings = { ...prev, ...patch };
        if (patch.duplexMode !== undefined) {
          merged.duplex = patch.duplexMode !== "single";
        }
        if (patch.colorMode !== undefined) {
          merged.grayscalePreview = patch.colorMode === "bw";
        }
        if (patch.bindingId !== undefined && patch.bindingMarginMm === undefined) {
          const bSpec = getBindingSpec(patch.bindingId);
          merged.bindingMarginMm = bSpec.gutterMm || 15;
          if (patch.bindingCostPerCopy === undefined) {
            merged.bindingCostPerCopy = bSpec.defaultCostInr;
          }
        }
        if (activeFile) {
          void runAnalysisForFile(activeFile, merged, false, false);
        }
        return merged;
      });
    },
    [activeFile, runAnalysisForFile]
  );

  const updateOverlays = useCallback((patch: Partial<PrintSettings["overlays"]>) => {
    setSettings((prev) => ({
      ...prev,
      overlays: { ...prev.overlays, ...patch },
    }));
  }, []);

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

      const nextSettings: PrintSettings = isImage
        ? {
            ...settings,
            mode: "photo",
            paperSizeId: settings.paperSizeId.startsWith("photo-")
              ? settings.paperSizeId
              : "photo-4x6",
            printerProfileId: "photo-minilab",
            bindingId: "none",
          }
        : {
            ...settings,
            mode: "document",
            paperSizeId: settings.paperSizeId.startsWith("photo-")
              ? "a4"
              : settings.paperSizeId,
            printerProfileId:
              settings.printerProfileId === "photo-minilab"
                ? "universal-safe"
                : settings.printerProfileId,
            bindingId: settings.bindingId, // preserves default "none" unless user chose binding
          };

      setSettings(nextSettings);
      await runAnalysisForFile(file, nextSettings, true, redirectToStudio);
    },
    [settings, runAnalysisForFile]
  );

  const loadSampleReport = useCallback(
    async (redirectToStudio = true) => {
      const sampleSettings: PrintSettings = {
        ...DEFAULT_PRINT_SETTINGS,
        mode: "document",
        paperSizeId: "a4",
        printerProfileId: "universal-safe",
        bindingId: "none", // Default unbound — user can tap College Report or Spiral preset anytime!
      };
      setSettings(sampleSettings);
      setActivePresetId(null);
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
    async (redirectToStudio = true) => {
      const sampleSettings: PrintSettings = {
        ...DEFAULT_PRINT_SETTINGS,
        mode: "photo",
        orientation: "landscape",
        paperSizeId: "photo-4x6",
        printerProfileId: "photo-minilab",
        bindingId: "none",
        photoFitMode: "fill-crop",
      };
      setSettings(sampleSettings);
      setActivePresetId("photolab-4x6");
      if (redirectToStudio) router.push("/studio");
      setIsAnalyzing(true);
      try {
        const sampleFile = await generateSamplePhotoLabImage();
        await runAnalysisForFile(sampleFile, sampleSettings, false, false);
        showToast("Loaded 16:9 Studio Photo sample.");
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
  }, []);

  const handleAutoFix = useCallback(
    async (passportSheetMode?: boolean) => {
      if (!activeFile || !report) return;
      setIsFixing(true);
      try {
        const fixed = await runAutoFix(activeFile, report, settings, { passportSheetMode });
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
          const updated = { ...prev, greenCoins: prev.greenCoins + 10 };
          saveUsageState(updated);
          return updated;
        });
        showToast(`Downloaded ${fixed.fileName} (+10 Green Coins dropped into jar).`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Auto-Fix failed on this file.");
      } finally {
        setIsFixing(false);
      }
    },
    [activeFile, report, settings, showToast]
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
          : `Activated ${tier === "printshop" ? "Print Shop Pro" : "Student & Creator"} preview.`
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
        toastMsg,
        showToast,
        updateSettings,
        updateOverlays,
        applyPreset,
        handleFileIncoming,
        loadSampleReport,
        loadSamplePhoto,
        clearFile,
        handleAutoFix,
        handleDownloadTextReport,
        saveCalibration,
        openUnlockModal: () => setUnlockOpen(true),
        openEcoModal: () => setEcoOpen(true),
        openPricingModal: () => setPricingOpen(true),
        setPlanTierPreview,
      }}
    >
      {children}

      {/* Global Toast (Bright Paper-Glass) */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-white text-[#1d352a] px-4 py-3 text-sm font-semibold shadow-xl border border-[#bbf7d0] flex items-center gap-2.5 max-w-md"
        >
          <span className="size-2.5 rounded-full bg-[#16a34a] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Global Modals */}
      <UnlockCreditDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        usage={usage}
        onRedeemCoins={() => {
          const updated = spendGreenCoinsForCredit(usage);
          if (updated) {
            setUsage(updated);
            showToast("Redeemed 30 Green Coins for +1 run.");
          }
        }}
        onCompleteAdReward={() => {
          const updated = grantAdRewardCredit(usage);
          setUsage(updated);
          showToast("Sponsor spot finished. +1 run unlocked.");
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
            showToast("Redeemed 30 Green Coins for +1 bonus run.");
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
