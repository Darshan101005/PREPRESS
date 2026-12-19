"use client";

import React, { useEffect, useState } from "react";
import { Cookie, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface CookiePrefs {
  essential: true;
  analytics: boolean;
  ads: boolean;
  savedAt: string;
}

const COOKIE_KEY = "prepress_cookie_prefs_v1";

interface CookieConsentProps {
  manageOpen: boolean;
  onManageOpenChange: (open: boolean) => void;
}

export function CookieConsent({ manageOpen, onManageOpenChange }: CookieConsentProps) {
  const [showBanner, setShowBanner] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COOKIE_KEY);
      if (!raw) {
        setShowBanner(true);
      } else {
        const parsed = JSON.parse(raw) as Partial<CookiePrefs>;
        setAnalytics(Boolean(parsed.analytics));
        setAds(Boolean(parsed.ads));
      }
    } catch {
      setShowBanner(true);
    }
  }, []);

  const persist = (nextAnalytics: boolean, nextAds: boolean) => {
    const payload: CookiePrefs = {
      essential: true,
      analytics: nextAnalytics,
      ads: nextAds,
      savedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(COOKIE_KEY, JSON.stringify(payload));
    } catch {
    }
    setAnalytics(nextAnalytics);
    setAds(nextAds);
    setShowBanner(false);
    onManageOpenChange(false);
  };

  return (
    <>
      {showBanner && !manageOpen && (
        <div
          role="region"
          aria-label="Cookie consent"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 rounded-2xl bg-white/95 backdrop-blur-md border border-[#dce7d8] shadow-[0_20px_48px_-14px_rgba(29,53,42,0.18)] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center shrink-0">
              <Cookie className="size-4" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold text-[#1d352a]">
                Privacy & local storage notice
              </h3>
              <p className="text-xs text-[#52685d] leading-relaxed">
                Prepress processes every PDF, Word file, and photo locally in your browser. We use essential local storage for your calibration, daily runs, and Green Coins.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              onClick={() => persist(true, true)}
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-semibold px-4 pressable"
            >
              Accept all
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => persist(false, false)}
              className="rounded-full border-[#dce7d8] text-[#1d352a] font-semibold px-3.5"
            >
              Essential only
            </Button>
            <button
              type="button"
              onClick={() => onManageOpenChange(true)}
              className="text-xs font-semibold text-[#9a3412] hover:underline ml-auto cursor-pointer"
            >
              Customize
            </button>
          </div>
        </div>
      )}

      <Dialog open={manageOpen} onOpenChange={onManageOpenChange}>
        <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white border border-[#dce7d8]">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-[#1d352a] flex items-center gap-2">
              <ShieldCheck className="size-5 text-[#16a34a]" />
              <span>Cookie & Local Storage Preferences</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#52685d]">
              Control how Prepress stores preferences on this browser. Uploaded documents are never persisted or sent to servers.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 my-2 text-xs">
            <div className="rounded-xl border border-[#dce7d8] bg-[#f7faf5] p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[#1d352a]">Essential local storage</div>
                <p className="text-[#52685d] mt-0.5">
                  Required for 1:1 screen calibration, currency choice, daily run counter, and Green Coins.
                </p>
              </div>
              <Switch checked disabled />
            </div>

            <label className="rounded-xl border border-[#dce7d8] bg-white p-3.5 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-[#1d352a]">Anonymous product analytics</div>
                <p className="text-[#52685d] mt-0.5">
                  Helps improve printer margin accuracy without collecting file contents.
                </p>
              </div>
              <Switch checked={analytics} onCheckedChange={setAnalytics} />
            </label>

            <label className="rounded-xl border border-[#dce7d8] bg-white p-3.5 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-[#1d352a]">Rewarded sponsor ads (Free tier)</div>
                <p className="text-[#52685d] mt-0.5">
                  Allows optional 5-second sponsor unlocks when free daily runs are exhausted.
                </p>
              </div>
              <Switch checked={ads} onCheckedChange={setAds} />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => persist(false, false)}
              className="rounded-full"
            >
              Essential only
            </Button>
            <Button
              size="sm"
              onClick={() => persist(analytics, ads)}
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-semibold px-5 pressable"
            >
              Save preferences
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
