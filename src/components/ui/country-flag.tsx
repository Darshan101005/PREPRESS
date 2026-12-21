"use client";

import React from "react";
import * as Flags from "country-flag-icons/react/3x2";
import { Globe } from "lucide-react";

type FlagComponent = React.ComponentType<React.SVGProps<SVGSVGElement> & { title?: string }>;

const FLAG_MAP = Flags as unknown as Record<string, FlagComponent | undefined>;

const CODE_ALIASES: Record<string, string> = {
  UK: "GB",
  GBR: "GB",
  BRITAIN: "GB",
  GREATBRITAIN: "GB",
  UNITEDKINGDOM: "GB",
  ENG: "GB",
  ENGLAND: "GB",
  SCOTLAND: "GB",
  WALES: "GB",
  EL: "GR",
  GRC: "GR",
  USA: "US",
  IND: "IN",
  AUS: "AU",
  CAN: "CA",
  DEU: "DE",
  FRA: "FR",
  SGP: "SG",
  ARE: "AE",
  UAE: "AE",
  JPN: "JP",
  NLD: "NL",
  CHE: "CH",
  KOR: "KR",
  CHN: "CN",
  BRA: "BR",
  MEX: "MX",
  ZAF: "ZA",
  NZL: "NZ",
  IRL: "IE",
  ESP: "ES",
  ITA: "IT",
  PRT: "PT",
  POL: "PL",
  SWE: "SE",
  NOR: "NO",
  DNK: "DK",
  FIN: "FI",
  MYS: "MY",
  IDN: "ID",
  THA: "TH",
  VNM: "VN",
  PHL: "PH",
  SAU: "SA",
  QAT: "QA",
  TUR: "TR",
  ISR: "IL",
  EGY: "EG",
  NGA: "NG",
  KEN: "KE",
};

const NAME_TO_CODE: [string, string][] = [
  ["united kingdom", "GB"],
  ["great britain", "GB"],
  ["britain", "GB"],
  ["england", "GB"],
  ["scotland", "GB"],
  ["wales", "GB"],
  ["northern ireland", "GB"],
  ["united states", "US"],
  ["india", "IN"],
  ["singapore", "SG"],
  ["united arab emirates", "AE"],
  ["australia", "AU"],
  ["canada", "CA"],
  ["germany", "DE"],
  ["france", "FR"],
  ["japan", "JP"],
  ["netherlands", "NL"],
  ["switzerland", "CH"],
  ["south korea", "KR"],
  ["ireland", "IE"],
  ["new zealand", "NZ"],
];

function resolveAlpha2(code?: string | null, name?: string | null): string | null {
  const rawCode = (code || "").trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (rawCode) {
    const mapped = CODE_ALIASES[rawCode] || rawCode;
    if (mapped.length === 2 && FLAG_MAP[mapped]) return mapped;
  }

  const rawName = (name || "").trim().toLowerCase();
  if (rawName) {
    for (const [needle, alpha2] of NAME_TO_CODE) {
      if (rawName.includes(needle) && FLAG_MAP[alpha2]) return alpha2;
    }
  }

  return null;
}

export function CountryFlag({
  code,
  name,
  className = "w-5 h-3.5 rounded-[3px] shrink-0 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]",
}: {
  code?: string | null;
  name?: string | null;
  className?: string;
}) {
  const alpha2 = resolveAlpha2(code, name);
  const SvgFlag = alpha2 ? FLAG_MAP[alpha2] : undefined;

  if (SvgFlag) {
    return (
      <SvgFlag
        title={name || alpha2 || undefined}
        aria-label={name || alpha2 || undefined}
        className={`inline-block object-cover ${className}`}
      />
    );
  }

  return (
    <span
      title={name || "Global"}
      className={`inline-flex items-center justify-center bg-[#f1f5f9] text-[#52685d] ${className}`}
    >
      <Globe className="size-3" />
    </span>
  );
}
