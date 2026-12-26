"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Headphones,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { AdminSelect } from "@/components/admin/admin-select";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { CountryFlag } from "@/components/ui/country-flag";

export interface SupportMessageRow {
  id: number;
  user_id: string | null;
  user_plan_tier: string | null;
  name: string;
  email: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  admin_reply: string | null;
  replied_by: string | null;
  replied_at: string | null;
  ipv4: string | null;
  ipv6: string | null;
  country: string | null;
  country_code: string | null;
  city: string | null;
  device_label: string | null;
  created_at: string;
  updated_at: string;
}

interface SupportCounts {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
}

function fmtLocal(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

const STATUS_STYLE: Record<string, string> = {
  open: "bg-[#fff5eb] text-[#9a3412] border-[#fdba74]",
  in_progress: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
  resolved: "bg-[#ecfdf3] text-[#15803d] border-[#bbf7d0]",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export function SupportPanel({
  onNotify,
  onOpenCountChange,
}: {
  onNotify: (n: { type: "ok" | "err"; text: string }) => void;
  onOpenCountChange?: (openCount: number) => void;
}) {
  const [messages, setMessages] = useState<SupportMessageRow[]>([]);
  const [counts, setCounts] = useState<SupportCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const hasLoadedRef = useRef(false);
  const onNotifyRef = useRef(onNotify);
  const onOpenCountChangeRef = useRef(onOpenCountChange);

  useEffect(() => {
    onNotifyRef.current = onNotify;
    onOpenCountChangeRef.current = onOpenCountChange;
  }, [onNotify, onOpenCountChange]);

  const loadMessages = useCallback(async (silent = false) => {
    if (!hasLoadedRef.current && !silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        q: query.trim(),
      });
      const res = await fetch(`/api/admin/support?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        onNotifyRef.current({ type: "err", text: data.error || "Failed to load support messages." });
        return;
      }
      const list = (data.messages || []) as SupportMessageRow[];
      setMessages(list);
      if (data.counts) {
        setCounts(data.counts);
        onOpenCountChangeRef.current?.(Number(data.counts.open || 0));
      }
      hasLoadedRef.current = true;
      setSelectedId((prev) => {
        if (prev && list.some((m) => Number(m.id) === Number(prev))) return prev;
        return list.length > 0 ? Number(list[0].id) : null;
      });
    } catch {
      onNotifyRef.current({ type: "err", text: "Could not reach support API." });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, query]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadMessages();
    }, 180);
    return () => clearTimeout(t);
  }, [loadMessages]);

  const selected = messages.find((m) => Number(m.id) === Number(selectedId)) || null;

  useEffect(() => {
    setReplyDraft("");
  }, [selectedId]);

  const handleStatusChange = async (id: number, nextStatus: string) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "status", status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify({ type: "err", text: data.error || "Could not update status." });
        return;
      }
      onNotify({ type: "ok", text: `Ticket #${id} marked as ${STATUS_LABEL[nextStatus] || nextStatus}.` });
      await loadMessages();
    } finally {
      setBusyId(null);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyDraft.trim()) return;
    setBusyId(Number(selected.id));
    try {
      const res = await fetch("/api/admin/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: Number(selected.id),
          action: "reply",
          replyText: replyDraft.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify({ type: "err", text: data.error || "Failed to send email reply." });
        return;
      }
      setReplyDraft("");
      onNotify({ type: "ok", text: `Reply emailed to ${selected.email} and Ticket #${selected.id} resolved.` });
      await loadMessages();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(`Delete support ticket #${id}? This action cannot be undone.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/support?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        onNotify({ type: "err", text: data.error || "Failed to delete ticket." });
        return;
      }
      onNotify({ type: "ok", text: `Deleted ticket #${id}.` });
      await loadMessages();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Customer Care
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Support Inbox
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Messages submitted through the public Contact Us page appear here in real time.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void loadMessages(true)}
          disabled={loading || refreshing}
          className="h-10 rounded-xl bg-white border-[#cde0ca] text-xs font-bold gap-1.5 px-4"
        >
          <RefreshCw className={`size-4 ${loading || refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {!counts ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl bg-white border border-[#dce7d8] p-4 sm:p-5 space-y-2.5">
              <Shimmer className="h-3 w-20 rounded" />
              <Shimmer className="h-7 w-12 rounded" />
            </div>
          ))
        ) : (
          <>
            <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-[#52685d]">
                <span className="font-semibold">Total Tickets</span>
                <span className="size-8 rounded-xl bg-[#ecfdf3] text-[#15803d] flex items-center justify-center">
                  <Headphones className="size-4" />
                </span>
              </div>
              <div className="font-measure text-2xl font-extrabold text-[#1d352a] mt-2">
                {counts.total}
              </div>
              <div className="text-[11px] text-[#52685d] mt-1">All contact submissions</div>
            </div>
            <div className={`rounded-2xl bg-white border p-4 sm:p-5 shadow-2xs ${counts.open > 0 ? "border-[#fdba74]" : "border-[#dce7d8]"}`}>
              <div className="flex items-center justify-between text-xs text-[#52685d]">
                <span className="font-semibold">Open</span>
                <span className="size-8 rounded-xl bg-[#fff5eb] text-[#ea580c] flex items-center justify-center">
                  <AlertTriangle className="size-4" />
                </span>
              </div>
              <div className="font-measure text-2xl font-extrabold text-[#ea580c] mt-2">
                {counts.open}
              </div>
              <div className="text-[11px] text-[#52685d] mt-1">Awaiting response</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-[#52685d]">
                <span className="font-semibold">In Progress</span>
                <span className="size-8 rounded-xl bg-[#eff6ff] text-[#1d4ed8] flex items-center justify-center">
                  <Clock className="size-4" />
                </span>
              </div>
              <div className="font-measure text-2xl font-extrabold text-[#1d4ed8] mt-2">
                {counts.in_progress}
              </div>
              <div className="text-[11px] text-[#52685d] mt-1">Being investigated</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-[#52685d]">
                <span className="font-semibold">Resolved</span>
                <span className="size-8 rounded-xl bg-[#ecfdf3] text-[#15803d] flex items-center justify-center">
                  <CheckCircle2 className="size-4" />
                </span>
              </div>
              <div className="font-measure text-2xl font-extrabold text-[#16a34a] mt-2">
                {counts.resolved}
              </div>
              <div className="text-[11px] text-[#52685d] mt-1">Replied or closed</div>
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ticket #, name, email, message, IP, or city..."
            className="w-full h-10 pl-10 pr-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] text-xs text-[#1d352a] placeholder:text-[#94a3b8] outline-none focus:bg-white focus:border-[#ea580c]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 size-6 rounded-full hover:bg-[#edf3eb] flex items-center justify-center text-[#64748b] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="w-44">
          <AdminSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: "All Statuses" },
              { value: "open", label: "Open Only" },
              { value: "in_progress", label: "In Progress" },
              { value: "resolved", label: "Resolved" },
            ]}
          />
        </div>
      </div>

      {loading && messages.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-white border border-[#dce7d8] p-4 space-y-2">
                <Shimmer className="h-4 w-36 rounded" />
                <Shimmer className="h-3 w-48 rounded" />
                <Shimmer className="h-3 w-full rounded" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4">
            <Shimmer className="h-6 w-52 rounded" />
            <Shimmer className="h-24 w-full rounded-xl" />
          </div>
        </div>
      ) : messages.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#dce7d8] p-12 text-center space-y-2">
          <div className="mx-auto size-12 rounded-2xl bg-[#f7faf5] border border-[#dce7d8] flex items-center justify-center text-[#52685d]">
            <Headphones className="size-6" />
          </div>
          <div className="font-display text-lg font-extrabold text-[#1d352a]">
            No support messages found
          </div>
          <p className="text-xs text-[#52685d] max-w-sm mx-auto">
            {query || statusFilter !== "all"
              ? "Try clearing your search or status filter."
              : "Messages submitted through the Contact Us page will show up here automatically."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            {messages.map((item) => {
              const active = Number(selected?.id) === Number(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(Number(item.id))}
                  className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    active
                      ? "bg-[#fff5eb]/60 border-[#ea580c] shadow-xs"
                      : "bg-white border-[#dce7d8] hover:border-[#bbf7d0] hover:bg-[#f7faf5]/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-measure text-[11px] font-bold text-[#64748b]">
                          #{item.id}
                        </span>
                        <span className="text-sm font-extrabold text-[#1d352a] truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-xs text-[#52685d] truncate mt-0.5">{item.email}</div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                        STATUS_STYLE[item.status] || STATUS_STYLE.open
                      }`}
                    >
                      {STATUS_LABEL[item.status] || item.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#3d5448] line-clamp-2 mt-2.5 leading-relaxed">
                    {item.message}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#edf3eb] text-[11px] text-[#64748b]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      {item.country_code && (
                        <CountryFlag
                          code={item.country_code}
                          name={item.country}
                          className="w-3.5 h-2.5 rounded-[2px] shrink-0"
                        />
                      )}
                      <span className="truncate">
                        {[item.city, item.country].filter(Boolean).join(", ") || item.ipv4 || "Direct"}
                      </span>
                    </span>
                    <span className="shrink-0">{fmtLocal(item.created_at)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {selected ? (
              <div className="rounded-3xl bg-white border border-[#dce7d8] p-6 space-y-5 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#edf3eb]">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-measure text-xs font-bold text-[#ea580c] bg-[#fff5eb] border border-[#fed7aa] px-2.5 py-0.5 rounded-full">
                        Ticket #{selected.id}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                          STATUS_STYLE[selected.status] || STATUS_STYLE.open
                        }`}
                      >
                        {STATUS_LABEL[selected.status] || selected.status}
                      </span>
                      {selected.user_plan_tier && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] text-[11px] font-bold uppercase">
                          {selected.user_plan_tier} User
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-extrabold text-[#1d352a] pt-1">
                      {selected.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#52685d]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1d352a]">
                        <Mail className="size-3.5 text-[#16a34a]" />
                        {selected.email}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5 text-[#64748b]" />
                        {fmtLocal(selected.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-36">
                      <AdminSelect
                        value={selected.status}
                        onChange={(val) => void handleStatusChange(Number(selected.id), val)}
                        options={[
                          { value: "open", label: "Open" },
                          { value: "in_progress", label: "In Progress" },
                          { value: "resolved", label: "Resolved" },
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      title="Delete ticket"
                      aria-label="Delete ticket"
                      disabled={busyId === Number(selected.id)}
                      onClick={() => void handleDelete(Number(selected.id))}
                      className="size-9 rounded-xl border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c] hover:bg-[#fee2e2] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#52685d] bg-[#f7faf5] border border-[#e2ece0] rounded-2xl px-4 py-3">
                  <span className="inline-flex items-center gap-1.5">
                    {selected.country_code ? (
                      <CountryFlag
                        code={selected.country_code}
                        name={selected.country}
                        className="w-4 h-3 rounded-[2px]"
                      />
                    ) : (
                      <MapPin className="size-3.5 text-[#16a34a]" />
                    )}
                    <span className="font-semibold text-[#1d352a]">
                      {[selected.city, selected.country].filter(Boolean).join(", ") || "Location unavailable"}
                    </span>
                  </span>
                  {(selected.ipv4 || selected.ipv6) && (
                    <span className="font-measure text-[11px] bg-white border border-[#dce7d8] px-2 py-0.5 rounded-lg text-[#1d352a]">
                      {selected.ipv4 || selected.ipv6}
                    </span>
                  )}
                  {selected.device_label && (
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Smartphone className="size-3.5 text-[#64748b]" />
                      <span>{selected.device_label}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#52685d]">
                    Customer Message
                  </div>
                  <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-4 text-sm text-[#1d352a] whitespace-pre-wrap leading-relaxed">
                    {selected.message}
                  </div>
                </div>

                {selected.admin_reply && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#15803d]">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5" />
                        <span>Sent Reply · {selected.replied_by || "Admin"}</span>
                      </span>
                      <span className="normal-case font-medium text-[#52685d]">
                        {fmtLocal(selected.replied_at)}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-[#ecfdf3] border border-[#bbf7d0] p-4 text-sm text-[#1d352a] whitespace-pre-wrap leading-relaxed">
                      {selected.admin_reply}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-[#edf3eb]">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="support-reply-box"
                      className="text-xs font-extrabold text-[#1d352a]"
                    >
                      Reply via Email (sent from support@tryprepress.xyz)
                    </label>
                    <span className="text-[11px] text-[#52685d]">
                      To: {selected.email}
                    </span>
                  </div>
                  <textarea
                    id="support-reply-box"
                    rows={4}
                    required
                    minLength={2}
                    maxLength={4000}
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder={`Write a reply to ${selected.name}...`}
                    className="w-full rounded-2xl border border-[#cde0ca] bg-[#f7faf5] px-4 py-3 text-sm text-[#1d352a] placeholder:text-[#94a3b8] outline-none focus:bg-white focus:border-[#ea580c] resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#52685d]">
                      <AlertTriangle className="size-3.5 text-[#ea580c]" />
                      <span>Sending a reply emails the user and marks this ticket Resolved.</span>
                    </span>
                    <Button
                      type="submit"
                      disabled={busyId === Number(selected.id) || replyDraft.trim().length < 2}
                      className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5 gap-1.5"
                    >
                      <Send className="size-3.5" />
                      <span>{busyId === Number(selected.id) ? "Sending..." : "Send Email Reply"}</span>
                    </Button>
                  </div>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
