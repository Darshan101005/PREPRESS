"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { MarkdownView } from "@/components/markdown-view";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "@/lib/site-settings-types";

type LegalDocKey = "privacy" | "terms" | "refund";

const DOC_META: Record<LegalDocKey, { label: string; title: string; route: string }> = {
  privacy: { label: "Privacy Policy", title: "Privacy Policy", route: "/privacy" },
  terms: { label: "Terms of Service", title: "Terms of Service", route: "/terms" },
  refund: { label: "Refund Policy", title: "Refund Policy", route: "/refund-policy" },
};

export function LegalCmsPanel() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [activeDoc, setActiveDoc] = useState<LegalDocKey>("privacy");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/site-settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSettings(mergeSiteSettings(data.settings));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentMarkdown =
    activeDoc === "privacy"
      ? settings.legal.privacyMarkdown
      : activeDoc === "terms"
        ? settings.legal.termsMarkdown
        : settings.legal.refundMarkdown;

  const setCurrentMarkdown = (value: string) => {
    setSettings((s) => ({
      ...s,
      legal:
        activeDoc === "privacy"
          ? { ...s.legal, privacyMarkdown: value }
          : activeDoc === "terms"
            ? { ...s.legal, termsMarkdown: value }
            : { ...s.legal, refundMarkdown: value },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/site-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ legal: settings.legal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save legal pages.");
      setSettings(mergeSiteSettings(data.settings));
      setFeedback({
        type: "ok",
        text: `${DOC_META[activeDoc].title} saved and published live to ${DOC_META[activeDoc].route}.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Save failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 w-full">
        <Shimmer className="h-8 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Shimmer className="h-[460px] w-full rounded-2xl" />
          <Shimmer className="h-[460px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Content &amp; Compliance
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Legal Pages Editor
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Edit Privacy Policy, Terms of Service, and Refund Policy in Markdown with instant live preview.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-full bg-white border border-[#dce7d8] p-1">
            {(["privacy", "terms", "refund"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveDoc(key);
                  setFeedback(null);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  activeDoc === key
                    ? "bg-[#16a34a] text-white"
                    : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                {DOC_META[key].label}
              </button>
            ))}
          </div>
          <Button
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5 gap-1.5"
          >
            <Save className="size-4" />
            <span>{saving ? "Publishing..." : "Publish Page"}</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertTriangle className="size-4 shrink-0" />
          )}
          <span className="font-semibold">{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden flex flex-col shadow-2xs">
          <div className="px-4 py-3 border-b border-[#edf3eb] bg-[#fafcf8] flex items-center justify-between text-xs font-bold text-[#1d352a]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="size-3.5 text-[#ea580c]" />
              Markdown Source ({DOC_META[activeDoc].route})
            </span>
            <span className="font-measure text-[10px] text-[#52685d]">
              Supports #, ##, ###, **bold**, - lists, [links](url)
            </span>
          </div>
          <textarea
            value={currentMarkdown}
            onChange={(e) => setCurrentMarkdown(e.target.value)}
            className="flex-1 min-h-[500px] w-full p-5 font-measure text-xs leading-relaxed text-[#1d352a] bg-white outline-none resize-none"
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden flex flex-col shadow-2xs">
          <div className="px-4 py-3 border-b border-[#edf3eb] bg-[#fafcf8] text-xs font-bold text-[#15803d]">
            Live Rendered Preview
          </div>
          <div className="p-6 overflow-y-auto max-h-[540px]">
            <MarkdownView content={currentMarkdown} />
          </div>
        </div>
      </div>
    </div>
  );
}
