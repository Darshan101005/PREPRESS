"use client";

import React, { useRef, useState } from "react";

interface MetallicCardProps {
  children: React.ReactNode;
  variant?: "pearl" | "mint-glass" | "peach-glass" | "frosted-glass";
  className?: string;
}

/**
 * Luminous Sunlit Satin-Paper & Frosted-Glass Tilt Card (Zero Dark Shades).
 * Tracks cursor position to cast subtle pearlescent light sheen and gentle 3D physical tilt.
 */
export function MetallicCard({
  children,
  variant = "pearl",
  className = "",
}: MetallicCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 9,
      gx: px * 100,
      gy: py * 100,
      hovered: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false });
  };

  const surfaceStyles: Record<NonNullable<MetallicCardProps["variant"]>, string> = {
    pearl:
      "bg-[linear-gradient(145deg,#ffffff_0%,#f7faf6_55%,#eef5ec_100%)] text-[#1d352a] border border-[#d6e4d3] shadow-[0_20px_48px_-22px_rgba(29,53,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)]",
    "mint-glass":
      "bg-[linear-gradient(145deg,#f2fdf5_0%,#e5f9eb_52%,#ffffff_100%)] text-[#1d352a] border border-[#9ae6b4] shadow-[0_24px_54px_-22px_rgba(22,163,74,0.18),inset_0_1px_0_rgba(255,255,255,0.95)]",
    "peach-glass":
      "bg-[linear-gradient(145deg,#fff9f2_0%,#ffefe0_52%,#ffffff_100%)] text-[#1d352a] border border-[#fdba74] shadow-[0_24px_54px_-22px_rgba(234,88,12,0.16),inset_0_1px_0_rgba(255,255,255,0.95)]",
    "frosted-glass":
      "bg-[linear-gradient(145deg,rgba(255,255,255,0.9)_0%,rgba(242,250,244,0.72)_100%)] backdrop-blur-xl text-[#1d352a] border border-[#d8e6d6] shadow-[0_18px_42px_-20px_rgba(29,53,42,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]",
  };

  const glareColor =
    variant === "peach-glass"
      ? "rgba(251, 146, 60, 0.22)"
      : variant === "mint-glass"
        ? "rgba(74, 222, 128, 0.24)"
        : "rgba(255, 255, 255, 0.72)";

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: tilt.hovered
          ? "transform 90ms linear"
          : "transform 400ms cubic-bezier(0.23, 1, 0.32, 1)",
      }}
      className={`relative rounded-2xl overflow-hidden will-change-transform ${surfaceStyles[variant]} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: tilt.hovered ? 1 : 0.3,
          background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, ${glareColor}, transparent 68%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
