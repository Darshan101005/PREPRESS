"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseCanvasZoomOptions {
  min?: number;
  max?: number;
  step?: number;
  initialScale?: number;
}

export function useCanvasZoom({
  min = 0.5,
  max = 3.5,
  step = 0.2,
  initialScale = 1,
}: UseCanvasZoomOptions = {}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(initialScale);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(
    null
  );

  const clampScale = useCallback(
    (val: number) => Math.max(min, Math.min(max, Number(val.toFixed(3)))),
    [min, max]
  );

  const zoomAtPoint = useCallback(
    (nextRaw: number, clientX?: number, clientY?: number) => {
      setScale((prevScale) => {
        const nextScale = clampScale(nextRaw);
        if (nextScale === prevScale) return prevScale;

        if (nextScale <= 1 && prevScale > 1 && nextScale === initialScale) {
          setOffset({ x: 0, y: 0 });
          return nextScale;
        }

        const el = containerRef.current;
        if (!el || clientX === undefined || clientY === undefined) {
          if (nextScale <= 1) setOffset({ x: 0, y: 0 });
          return nextScale;
        }

        const rect = el.getBoundingClientRect();
        const relX = clientX - (rect.left + rect.width / 2);
        const relY = clientY - (rect.top + rect.height / 2);
        const ratio = nextScale / prevScale;

        setOffset((prev) =>
          nextScale <= 1
            ? { x: 0, y: 0 }
            : {
                x: relX - (relX - prev.x) * ratio,
                y: relY - (relY - prev.y) * ratio,
              }
        );
        return nextScale;
      });
    },
    [clampScale, initialScale]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0016);
      zoomAtPoint(scale * factor, e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scale, zoomAtPoint]);

  const zoomIn = useCallback(() => zoomAtPoint(scale + step), [scale, step, zoomAtPoint]);
  const zoomOut = useCallback(() => zoomAtPoint(scale - step), [scale, step, zoomAtPoint]);
  const resetZoom = useCallback(() => {
    setScale(initialScale);
    setOffset({ x: 0, y: 0 });
  }, [initialScale]);

  const startPan = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (scale <= 1) return;
      const target = e.target as HTMLElement;
      if (target.closest("[data-no-pan='true'], button, input")) return;
      setIsPanning(true);
      panOriginRef.current = {
        px: e.clientX,
        py: e.clientY,
        ox: offset.x,
        oy: offset.y,
      };
    },
    [scale, offset.x, offset.y]
  );

  const movePan = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!panOriginRef.current) return;
    const dx = e.clientX - panOriginRef.current.px;
    const dy = e.clientY - panOriginRef.current.py;
    setOffset({
      x: panOriginRef.current.ox + dx,
      y: panOriginRef.current.oy + dy,
    });
  }, []);

  const endPan = useCallback(() => {
    setIsPanning(false);
    panOriginRef.current = null;
  }, []);

  return {
    containerRef,
    scale,
    percent: Math.round(scale * 100),
    offset,
    isPanning,
    zoomIn,
    zoomOut,
    resetZoom,
    setScaleDirect: (s: number) => {
      const clamped = clampScale(s);
      setScale(clamped);
      if (clamped <= 1) setOffset({ x: 0, y: 0 });
    },
    panHandlers: {
      onPointerDown: startPan,
      onPointerMove: movePan,
      onPointerUp: endPan,
      onPointerLeave: endPan,
    },
    transformStyle: {
      transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
      transformOrigin: "center center",
      transition: isPanning ? "none" : "transform 140ms cubic-bezier(0.22, 1, 0.36, 1)",
    } as React.CSSProperties,
  };
}
