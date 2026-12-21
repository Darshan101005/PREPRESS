import type { Metadata } from "next";
import React from "react";
import { AdminShellProvider } from "@/components/admin/admin-context";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShellProvider>{children}</AdminShellProvider>;
}
