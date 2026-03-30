"use client";

import { useEffect, useRef, useState } from "react";
import { normalizePrototypeUrl } from "@/lib/url-normalize";

type Analysis = {
  paragraph: string;
  suggestions: string[];
  vibePrompt: string;
};

function BoltIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.75a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 011.272.71z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Analysis | null>(null);
  const [copied, setCopied] = useState(false);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const overviewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      urlInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!result) return;
    const t = window.setTimeout(() => {
      overviewRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
    return () => window.clearTimeout(t);
  }, [result]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Enter a prototype URL.");
      setResult(null);
      setCopied(false);
      return;
    }
    if (loading) return;

    let normalized: string;
    try {
      normalized = normalizePrototypeUrl(trimmed);
      new URL(normalized);
    } catch {
      setError("Enter a valid URL.");
      setResult(null);
      setCopied(false);
      return;
    }

    setError(null);
    setResult(null);
    setCopied(false);
    setLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      });
      const data = (await res.json()) as Analysis & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        return;
      }
      if ("error" in data && data.error) {
        setError(data.error);
        return;
      }
      setResult({
        paragraph: data.paragraph,
        suggestions: data.suggestions,
        vibePrompt: data.vibePrompt,
      });
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function copySuggestions() {
    if (!result?.suggestions.length) return;
    try {
      const text = result.suggestions.map((s) => `• ${s}`).join("\n");
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  return (
    <>
      <main className="flex w-full max-w-[100vw] flex-col items-center pb-24 pt-16 text-center sm:pb-32 sm:pt-24 md:pt-28">
        {/* Side art is full-bleed (flush to viewport) */}
        <div className="flex w-full flex-col items-stretch gap-10 lg:flex-row lg:items-start lg:justify-between lg:gap-0">
          <div
            className="hero-animate-in-side-left pointer-events-none hidden shrink-0 select-none lg:block lg:w-[min(40vw,440px)] lg:pl-0"
            aria-hidden
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- decorative raster asset */}
            <img
              src="/hero-left.png"
              alt=""
              className="block h-auto w-full align-top"
            />
          </div>

          <div className="flex w-full min-w-0 flex-1 flex-col items-center px-4 sm:px-6">
            <header className="mb-12 w-full max-w-[36rem] space-y-5 sm:mb-14 sm:space-y-6">
              <h1 className="hero-animate-in mx-auto text-[2.55rem] font-medium leading-[1.08] tracking-[-2px] text-[var(--fg)] sm:text-[3.3rem] md:text-[3.9rem]">
                Visual analyzer for
                <br />
                your prototypes.
              </h1>
              <p className="hero-animate-in-delayed mx-auto max-w-[32rem] text-[1.0625rem] font-normal leading-snug tracking-[-0.02em] text-[var(--muted)] sm:text-[1.125rem] md:text-[1.25rem]">
                Get a visual breakdown, interaction insights, and a ready-to-use prompt to
                improve it.
              </p>
            </header>

            <form onSubmit={onSubmit} className="w-full max-w-[28rem] space-y-5">
          <div className="input-pill-shell hero-animate-in-delay-2 flex w-full items-center rounded-full border border-[var(--border-input)] bg-[var(--surface-input)] px-5 py-1 sm:px-6 sm:py-1">
            <input
              ref={urlInputRef}
              type="text"
              name="url"
              inputMode="url"
              autoComplete="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Prototype URL"
              aria-label="Prototype URL"
              disabled={loading}
              className="min-h-11 w-full min-w-0 border-0 bg-transparent py-2.5 text-left text-[17px] font-normal text-[var(--fg)] caret-[var(--fg)] outline-none placeholder:text-[var(--muted-soft)] disabled:opacity-45"
            />
          </div>
          <div className="hero-animate-in-delay-3 flex justify-center">
            <button
              type="submit"
              className="group analyze-btn relative flex h-14 min-h-[56px] w-[156px] min-w-[156px] max-w-[156px] shrink-0 items-stretch justify-center overflow-hidden rounded-full px-2 py-0 text-[17px] font-semibold leading-none text-[var(--btn-mint-fg)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fg)]"
            >
              {loading ? (
                <span className="flex h-14 min-h-[56px] w-full items-center justify-center gap-1.5">
                  Analyzing…
                  <BoltIcon className="shrink-0" />
                </span>
              ) : (
                <span className="relative h-14 min-h-[56px] w-full min-w-0 overflow-hidden">
                  <span className="flex flex-col transition-transform duration-300 ease-out will-change-transform group-hover:-translate-y-14 group-focus-visible:-translate-y-14 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-focus-visible:translate-y-0">
                    <span className="flex h-14 min-h-[56px] shrink-0 items-center justify-center gap-1.5">
                      Analyze
                      <BoltIcon className="shrink-0" />
                    </span>
                    <span className="flex h-14 min-h-[56px] shrink-0 items-center justify-center gap-1.5">
                      Analyze
                      <BoltIcon className="shrink-0" />
                    </span>
                  </span>
                </span>
              )}
            </button>
          </div>
        </form>
          </div>

          <div
            className="hero-animate-in-side-right pointer-events-none hidden shrink-0 select-none lg:block lg:w-[min(40vw,440px)] lg:pr-0"
            aria-hidden
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- decorative raster asset */}
            <img
              src="/hero-right.png"
              alt=""
              className="block h-auto w-full align-top"
            />
          </div>
        </div>

        {error && (
          <p
            className="mt-10 w-full max-w-xl px-4 text-[14px] font-medium leading-snug text-[var(--error)] sm:px-6"
            role="alert"
          >
            {error}
          </p>
        )}

        {result && (
          <section className="relative z-10 mt-[calc(5rem-200px)] w-full max-w-xl space-y-12 border-t border-[var(--divider)] px-4 pt-16 text-center sm:mt-[calc(6rem-200px)] sm:px-6 sm:pt-20">
            <div ref={overviewRef}>
              <p className="text-left text-[17px] font-normal leading-[1.47059] tracking-[-0.022em] text-[var(--fg)]">
                {result.paragraph.replace(/\s*\n+\s*/g, " ").trim()}
              </p>
            </div>

            <div className="w-full">
              <div className="mb-3 flex flex-row items-start justify-between gap-4 text-left">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted-soft)]">
                  Suggestions — Prompt
                </h2>
                <button
                  type="button"
                  onClick={copySuggestions}
                  className="inline-flex shrink-0 items-center gap-1.5 text-[17px] font-medium text-[#02bc75] hover:underline"
                >
                  {copied ? (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  ) : (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <ul className="list-outside list-disc space-y-3 pl-5 text-left text-[17px] font-normal leading-[1.47059] tracking-[-0.022em] text-[var(--fg)] marker:text-[var(--muted)]">
                {result.suggestions.map((s, i) => (
                  <li key={i} className="pl-1">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>

      <button
        type="button"
        aria-label="Focus URL field"
        onClick={() => document.querySelector<HTMLInputElement>('input[name="url"]')?.focus()}
        className="fixed bottom-6 right-6 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--chat-border)] bg-[var(--chat-bg)] text-[var(--fg)] shadow-[var(--chat-shadow)] transition-transform hover:scale-105 active:scale-95"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 7.5 7.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </button>
    </>
  );
}
