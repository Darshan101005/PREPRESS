"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={keyIdx++} className="font-bold text-[#1d352a]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={keyIdx++}
          className="rounded bg-[#f1f6ef] border border-[#dce7d8] px-1.5 py-0.5 font-measure text-[0.85em] text-[#1d352a]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        const href = m[2];
        const safeHref =
          href.startsWith("https://") ||
          href.startsWith("http://") ||
          href.startsWith("mailto:") ||
          (href.startsWith("/") && !href.startsWith("//"))
            ? href
            : "#";
        parts.push(
          <a
            key={keyIdx++}
            href={safeHref}
            target={safeHref.startsWith("http") ? "_blank" : undefined}
            rel={safeHref.startsWith("http") ? "noopener noreferrer" : undefined}
            className="font-semibold text-[#ea580c] hover:underline"
          >
            {m[1]}
          </a>
        );
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function MarkdownView({ content }: { content: string }) {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key++} className="list-disc pl-5 space-y-1.5 text-sm text-[#3d5448]">
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2).trim());
      continue;
    }

    flushList();

    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={key++} className="font-display text-base font-bold text-[#1d352a] pt-2">
          {renderInline(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={key++} className="font-display text-lg font-extrabold text-[#1d352a] pt-4">
          {renderInline(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={key++} className="font-display text-2xl font-extrabold text-[#1d352a] pb-1">
          {renderInline(line.slice(2))}
        </h1>
      );
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-4 border-[#16a34a] bg-[#f7faf5] px-4 py-2.5 rounded-r-xl text-sm text-[#3d5448]"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
    } else {
      blocks.push(
        <p key={key++} className="text-sm text-[#3d5448] leading-relaxed">
          {renderInline(line)}
        </p>
      );
    }
  }

  flushList();

  return <div className="space-y-3">{blocks}</div>;
}
