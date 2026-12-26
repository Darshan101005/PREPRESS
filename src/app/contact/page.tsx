"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { usePrepress } from "@/context/prepress-context";

export default function ContactPage() {
  const { usage, hydrated } = usePrepress();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketId: number;
    name: string;
    email: string;
  } | null>(null);

  const prefilledRef = useRef(false);

  useEffect(() => {
    if (!hydrated || prefilledRef.current) return;
    if (usage.userName || usage.userEmail) {
      prefilledRef.current = true;
      if (usage.userName) setName((prev) => prev || usage.userName || "");
      if (usage.userEmail) setEmail((prev) => prev || usage.userEmail || "");
    }
  }, [hydrated, usage.userName, usage.userEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send your message. Please try again.");
        return;
      }
      setSubmittedTicket({
        ticketId: Number(data.ticketId),
        name: name.trim(),
        email: email.trim(),
      });
      setMessage("");
    } catch {
      setError("Network error while sending your message. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1">
        <section className="max-w-[1040px] mx-auto px-5 sm:px-8 pt-12 pb-20 sm:pt-16">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              SUPPORT &amp; INQUIRIES
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.06] text-[#1d352a]">
              Contact Us
            </h1>
            <p className="text-base text-[#52685d] leading-relaxed">
              Have a question about print specifications, billing, refunds, or custom print shop workflows? Send us a message and our team will respond directly to your inbox.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <div className="lg:col-span-7 rounded-3xl bg-white border border-[#dce7d8] p-6 sm:p-8 shadow-2xs">
              {submittedTicket ? (
                <div className="py-6 text-center space-y-5">
                  <div className="mx-auto size-14 rounded-2xl bg-[#ecfdf3] border border-[#bbf7d0] flex items-center justify-center text-[#16a34a]">
                    <CheckCircle2 className="size-7" />
                  </div>
                  <div className="space-y-2">
                    <div className="font-measure text-xs font-bold uppercase tracking-wider text-[#15803d]">
                      Ticket #{submittedTicket.ticketId} Received
                    </div>
                    <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">
                      Message sent successfully
                    </h2>
                    <p className="text-sm text-[#52685d] max-w-md mx-auto leading-relaxed">
                      Thank you, <strong className="text-[#1d352a]">{submittedTicket.name}</strong>. Our support team has received your inquiry and will reply to{" "}
                      <strong className="text-[#1d352a]">{submittedTicket.email}</strong> shortly.
                    </p>
                  </div>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSubmittedTicket(null)}
                      className="inline-flex items-center justify-center h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer pressable"
                    >
                      Send another message
                    </button>
                    <Link
                      href="/studio"
                      className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#f7faf5] hover:bg-[#ecfdf3] border border-[#cde0ca] text-sm font-bold text-[#1d352a] transition-colors"
                    >
                      <span>Back to Studio</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                      Send us a message
                    </h2>
                    <p className="text-xs text-[#52685d]">
                      All fields are required. Please include relevant details if you are writing about a billing or print question.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-4 py-3 text-xs font-medium text-[#991b1b] flex items-center gap-2.5"
                    >
                      <AlertTriangle className="size-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-bold text-[#3d5448]"
                    >
                      Name
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 text-sm text-[#1d352a] placeholder:text-[#94a3b8] outline-none focus:bg-white focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/15 transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-bold text-[#3d5448]"
                    >
                      Email ID
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 text-sm text-[#1d352a] placeholder:text-[#94a3b8] outline-none focus:bg-white focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/15 transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-bold text-[#3d5448]"
                      >
                        Message
                      </label>
                      <span className="font-measure text-[11px] text-[#64748b]">
                        {message.length} / 4000
                      </span>
                    </div>
                    <textarea
                      id="contact-message"
                      name="message"
                      required
                      minLength={10}
                      maxLength={4000}
                      rows={6}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us how we can help with your print workflow, account, or plan..."
                      className="w-full rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 py-3 text-sm text-[#1d352a] placeholder:text-[#94a3b8] outline-none focus:bg-white focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/15 transition-all resize-y"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-7 rounded-full bg-[#ea580c] hover:bg-[#f97316] disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-all cursor-pointer pressable"
                  >
                    <Send className="size-4" />
                    <span>{busy ? "Sending message..." : "Send Message"}</span>
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-3xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs">
                <h2 className="font-display text-lg font-extrabold text-[#1d352a]">
                  What to expect
                </h2>
                <div className="space-y-4 text-sm text-[#52685d]">
                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center shrink-0">
                      <Clock className="size-4" />
                    </div>
                    <div>
                      <div className="font-bold text-[#1d352a] text-xs">Fast support turnaround</div>
                      <p className="text-xs text-[#52685d] mt-0.5 leading-relaxed">
                        Every submission creates a tracked support ticket reviewed directly by our team.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-xl bg-[#fff5eb] border border-[#fed7aa] text-[#ea580c] flex items-center justify-center shrink-0">
                      <MessageSquare className="size-4" />
                    </div>
                    <div>
                      <div className="font-bold text-[#1d352a] text-xs">Direct email follow-up</div>
                      <p className="text-xs text-[#52685d] mt-0.5 leading-relaxed">
                        We reply straight to the Email ID you provide, including refund and account inquiries.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center shrink-0">
                      <Lock className="size-4" />
                    </div>
                    <div>
                      <div className="font-bold text-[#1d352a] text-xs">Browser-private files</div>
                      <p className="text-xs text-[#52685d] mt-0.5 leading-relaxed">
                        Never attach confidential documents unless requested — all Prepress inspection happens locally in your browser.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-[#dce7d8] p-6 space-y-3 shadow-2xs">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803d]">
                  <ShieldCheck className="size-4" />
                  <span>Quick self-service links</span>
                </div>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Looking for margin specs, binding rules, or refund eligibility? You might find an immediate answer in our docs:
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href="/faq"
                    className="px-3.5 py-1.5 rounded-full bg-[#f7faf5] hover:bg-[#ecfdf3] border border-[#cde0ca] text-xs font-bold text-[#1d352a] transition-colors"
                  >
                    Browse FAQs
                  </Link>
                  <Link
                    href="/refund-policy"
                    className="px-3.5 py-1.5 rounded-full bg-[#f7faf5] hover:bg-[#ecfdf3] border border-[#cde0ca] text-xs font-bold text-[#1d352a] transition-colors"
                  >
                    Refund Policy
                  </Link>
                  <Link
                    href="/pricing"
                    className="px-3.5 py-1.5 rounded-full bg-[#f7faf5] hover:bg-[#ecfdf3] border border-[#cde0ca] text-xs font-bold text-[#1d352a] transition-colors"
                  >
                    Plans &amp; Pricing
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
