"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function GoogleAnalyticsRouteTracker({ measurementId }: { measurementId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (!measurementId || typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    const query = searchParams?.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname || "/";

    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastTrackedRef.current = pagePath;
      return;
    }

    if (lastTrackedRef.current === pagePath) return;
    lastTrackedRef.current = pagePath;

    if (typeof window.gtag === "function") {
      window.gtag("config", measurementId, {
        page_path: pagePath,
        page_location: window.location.href,
        page_title: document.title,
      });
    }
  }, [measurementId, pathname, searchParams]);

  return null;
}
