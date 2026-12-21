"use client";

import React from "react";

export function Shimmer({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block rounded-lg bg-gradient-to-r from-[#e7efe4] via-[#f5faf3] to-[#e7efe4] bg-[length:200%_100%] animate-shimmer ${className}`}
    />
  );
}
