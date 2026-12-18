"use client";

import React from "react";

/**
 * Custom Bright Paper-with-Correction Emblem:
 * Crisp white folded paper sheet with orange margin/trim correction bars
 * and a bold botanical green verified checkmark.
 */
export function PrepressLogo({ size = 42 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative rounded-xl bg-gradient-to-br from-[#ecfdf3] via-white to-[#fff3e8] border border-[#cde4cf] shadow-[0_6px_16px_-4px_rgba(22,163,74,0.18)] flex items-center justify-center shrink-0"
    >
      <svg
        viewBox="0 0 40 40"
        className="w-[78%] h-[78%]"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 6H24L31 13V33C31 34.1 30.1 35 29 35H10C8.9 35 8 34.1 8 33V8C8 6.9 8.9 6 10 6Z"
          fill="#FFFFFF"
          stroke="#16A34A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M24 6V12C24 12.6 24.4 13 25 13H31"
          fill="#DCFCE7"
          stroke="#16A34A"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect x="8.8" y="9" width="3.4" height="23" rx="1" fill="#F97316" fillOpacity="0.28" />
        <line
          x1="12.5"
          y1="8.5"
          x2="12.5"
          y2="32.5"
          stroke="#EA580C"
          strokeWidth="1.4"
          strokeDasharray="2 1.8"
        />
        <line
          x1="10"
          y1="30.5"
          x2="29"
          y2="30.5"
          stroke="#EA580C"
          strokeWidth="1.4"
          strokeDasharray="2 1.8"
        />
        <path d="M5 10H7M5 30H7M33 30H35" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="22.5" cy="21.5" r="6" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.5" />
        <path
          d="M19.7 21.6L21.6 23.5L25.5 19.6"
          stroke="#15803D"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

interface AssetIconProps {
  size?: number;
  className?: string;
}

export function GoldCoin3D({ size = 24, className = "" }: AssetIconProps) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/green-coin.png"
        alt="Green Coin"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
}

export function SaveTrees3D({ size = 62, className = "" }: AssetIconProps) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/save-trees.png"
        alt="Trees Preserved"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
}

export function CarbonEmission3D({ size = 62, className = "" }: AssetIconProps) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/carbon-emission.png"
        alt="CO2 Avoided"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
}

export function Droplet3D({ size = 44, className = "" }: AssetIconProps) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/droplet.png"
        alt="Pulp Water Saved"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
}
