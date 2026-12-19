"use client";

import React from "react";

export function PrepressLogo({ size = 44 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex items-center justify-center shrink-0"
    >
      <svg
        viewBox="3 4 34 33"
        className="w-full h-full drop-shadow-[0_3px_6px_rgba(22,163,74,0.16)]"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 6H24L31 13V33C31 34.1 30.1 35 29 35H10C8.9 35 8 34.1 8 33V8C8 6.9 8.9 6 10 6Z"
          fill="#FFFFFF"
          stroke="#16A34A"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M24 6V12C24 12.6 24.4 13 25 13H31"
          fill="#DCFCE7"
          stroke="#16A34A"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <rect x="8.9" y="9" width="3.5" height="23" rx="1" fill="#EA580C" fillOpacity="0.24" />
        <line
          x1="12.6"
          y1="8.5"
          x2="12.6"
          y2="32.5"
          stroke="#EA580C"
          strokeWidth="1.45"
          strokeDasharray="2 1.8"
        />
        <line
          x1="10"
          y1="30.5"
          x2="29"
          y2="30.5"
          stroke="#EA580C"
          strokeWidth="1.45"
          strokeDasharray="2 1.8"
        />
        <path d="M4.5 10H6.8M4.5 30H6.8M33.2 30H35.5" stroke="#F97316" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="22.5" cy="21.5" r="6" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.6" />
        <path
          d="M19.7 21.6L21.6 23.5L25.5 19.6"
          stroke="#15803D"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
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
