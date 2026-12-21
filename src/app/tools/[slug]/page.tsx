import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ToolRunner } from "@/components/tools/tool-runner";
import { getToolBySlug, PREPRESS_TOOLS } from "@/lib/tools-catalog";

export function generateStaticParams() {
  return PREPRESS_TOOLS.map((t) => ({ slug: t.slug }));
}

async function ToolPageBody({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) notFound();
  return <ToolRunner tool={tool} />;
}

export default function SingleToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-16 text-center text-sm text-[#52685d]">
              Loading prepress tool...
            </div>
          }
        >
          <ToolPageBody params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
