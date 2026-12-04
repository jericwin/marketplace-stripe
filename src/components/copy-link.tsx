"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

export function CopyLink() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = new URL(window.location.href);
    url.search = "";
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url.toString());
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-chip font-semibold hover:bg-hairline"
    >
      {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
