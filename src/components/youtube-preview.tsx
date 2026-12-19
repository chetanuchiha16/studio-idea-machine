"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import {
  type GeneratedMetadata,
  type KindOption,
  type ToneOption,
} from "@/lib/idea-machine";

interface YouTubePreviewProps {
  output: GeneratedMetadata | null;
  kind: KindOption;
  tone: ToneOption;
  studioName: string;
  selectedTitleIndex: number;
  selectedThumbnailIndex: number;
  isLoading: boolean;
  onSelectThumbnail: (index: number) => void;
}

const THUMBNAIL_BACKDROPS: Record<ToneOption, string> = {
  Cinematic:
    "radial-gradient(ellipse 80% 70% at 18% 82%, rgba(255, 122, 61, 0.42), transparent 62%), radial-gradient(ellipse 65% 60% at 85% 18%, rgba(242, 185, 120, 0.2), transparent 65%), linear-gradient(145deg, #1a120e 0%, #0d0d12 58%, #070709 100%)",
  Dark:
    "radial-gradient(ellipse 75% 65% at 78% 78%, rgba(255, 106, 43, 0.34), transparent 60%), radial-gradient(ellipse 50% 50% at 15% 20%, rgba(255, 255, 255, 0.08), transparent 60%), linear-gradient(155deg, #111116 0%, #09090c 55%, #040406 100%)",
  Playful:
    "radial-gradient(ellipse 70% 70% at 20% 25%, rgba(255, 138, 76, 0.5), transparent 62%), radial-gradient(ellipse 60% 60% at 85% 80%, rgba(255, 198, 120, 0.34), transparent 60%), linear-gradient(135deg, #24150e 0%, #16131c 62%, #0d0c11 100%)",
  Emotional:
    "radial-gradient(ellipse 85% 65% at 50% 100%, rgba(255, 122, 61, 0.36), transparent 65%), radial-gradient(ellipse 60% 50% at 20% 15%, rgba(235, 152, 130, 0.24), transparent 60%), linear-gradient(160deg, #1a1316 0%, #0e0d12 60%, #08070a 100%)",
  Hype:
    "linear-gradient(122deg, rgba(255, 122, 61, 0.55) 0%, rgba(217, 72, 15, 0.22) 34%, transparent 62%), radial-gradient(circle at 82% 28%, rgba(255, 200, 140, 0.26), transparent 48%), linear-gradient(145deg, #1b0f0a 0%, #0b0b0f 65%)",
};

const DESCRIPTION_PREVIEW_LIMIT = 155;

export function YouTubePreview({
  output,
  kind,
  tone,
  studioName,
  selectedTitleIndex,
  selectedThumbnailIndex,
  isLoading,
  onSelectThumbnail,
}: YouTubePreviewProps) {
  const [expanded, setExpanded] = useState(false);

  const channelLabel = studioName.trim() || "Your Studio";
  const channelInitial = channelLabel.charAt(0).toUpperCase() || "S";
  const durationLabel = kind === "song" ? "03:48" : "04:12";

  const selectedTitle =
    output?.titles[selectedTitleIndex] ?? output?.titles[0] ?? "";
  const selectedThumbnail =
    output?.thumbnails[selectedThumbnailIndex] ?? output?.thumbnails[0] ?? "";
  const fullDescription = output?.description ?? "";
  const previewHashtags = output?.hashtags.slice(0, 4) ?? [];

  const needsTruncation = fullDescription.length > DESCRIPTION_PREVIEW_LIMIT;
  const displayedDescription =
    expanded || !needsTruncation
      ? fullDescription
      : `${fullDescription.slice(0, DESCRIPTION_PREVIEW_LIMIT).trimEnd()}…`;

  return (
    <section aria-label="Live YouTube preview" className="w-full">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
          YouTube Preview
        </span>
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-faint">
          {kind} / {tone}
        </span>
      </div>

      {/* 16:9 Cinematic Thumbnail Stage */}
      <div
        style={{ background: THUMBNAIL_BACKDROPS[tone] }}
        className="relative aspect-video w-full overflow-hidden rounded-2xl border border-line/90 shadow-studio"
      >
        {/* Subtle horizontal cinema texture lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.6) 0px, rgba(255,255,255,0.6) 1px, transparent 1px, transparent 4px)",
          }}
        />

        {/* Quiet viewfinder corners */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-3.5 size-3 border-l border-t border-white/30"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-3.5 size-3 border-r border-t border-white/30"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 left-3.5 size-3 border-b border-l border-white/30"
        />

        {/* Center text */}
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center">
          {isLoading ? (
            <div className="w-3/5 space-y-2.5" aria-hidden="true">
              <div className="mx-auto h-7 w-full animate-pulse rounded bg-white/15" />
              <div className="mx-auto h-5 w-2/3 animate-pulse rounded bg-white/10" />
            </div>
          ) : output ? (
            <p className="max-w-[14ch] text-balance font-display text-[clamp(1.5rem,3.1vw,2.35rem)] font-bold uppercase leading-[0.98] tracking-[-0.03em] text-[#f8f6f2] drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]">
              {selectedThumbnail}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white/80 backdrop-blur-sm">
                <Play className="ml-0.5 size-4 fill-current" />
              </span>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/60">
                16:9 Thumbnail Frame
              </p>
            </div>
          )}
        </div>

        {/* Duration badge */}
        <span className="absolute bottom-3 right-3 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
          {durationLabel}
        </span>

        {/* Thin YouTube-style progress line at base */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15"
        >
          <div className="h-full w-1/3 bg-[#ff7a3d]" />
        </div>
      </div>

      {/* Inline quick-swap thumbnail controls */}
      {output && output.thumbnails.length > 0 && (
        <div className="mt-2.5 flex items-center gap-1.5">
          {output.thumbnails.map((thumb, index) => {
            const active = index === selectedThumbnailIndex;
            return (
              <button
                key={`${index}-${thumb}`}
                type="button"
                onClick={() => onSelectThumbnail(index)}
                aria-pressed={active}
                className={`min-w-0 flex-1 truncate rounded-lg border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.04em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active
                    ? "border-accent/70 bg-accent-soft text-accent"
                    : "border-line bg-transparent text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {thumb}
              </button>
            );
          })}
        </div>
      )}

      {/* Watch Metadata (open editorial stack, hairline divider only) */}
      <div className="mt-5">
        {isLoading ? (
          <div className="space-y-3" aria-hidden="true">
            <div className="h-6 w-11/12 animate-pulse rounded bg-surface-elevated" />
            <div className="h-6 w-2/3 animate-pulse rounded bg-surface-elevated" />
            <div className="flex items-center gap-3 pt-2">
              <div className="size-9 animate-pulse rounded-full bg-surface-elevated" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-surface-elevated" />
                <div className="h-3 w-20 animate-pulse rounded bg-surface-elevated" />
              </div>
            </div>
          </div>
        ) : !output ? (
          <div className="space-y-3">
            <h3 className="font-display text-[20px] font-semibold leading-snug tracking-[-0.02em] text-muted/70">
              Your selected title appears here
            </h3>
            <div className="flex items-center gap-3 py-1">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-surface-elevated font-display text-[14px] font-semibold text-accent">
                {channelInitial}
              </span>
              <div>
                <p className="text-[13px] font-medium text-ink">{channelLabel}</p>
                <p className="font-mono text-[11px] text-faint">
                  Just now · Preview
                </p>
              </div>
            </div>
            <p className="border-t border-line pt-3 text-[13px] leading-relaxed text-faint">
              Generate a release package, then click any title or thumbnail line
              to preview it in context before publishing.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div>
              <h3 className="font-display text-[20px] font-semibold leading-[1.22] tracking-[-0.02em] text-ink">
                {selectedTitle}
              </h3>
              <p className="mt-1.5 font-mono text-[11px] text-faint tabular-nums">
                {selectedTitle.length}/70 chars · Title {selectedTitleIndex + 1} of{" "}
                {output.titles.length}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-[14px] font-semibold text-accent">
                {channelInitial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium text-ink">
                  {channelLabel}
                </p>
                <p className="font-mono text-[11px] text-faint">
                  Preview · Ready to publish
                </p>
              </div>
            </div>

            {/* Description excerpt with more / less toggle */}
            <div className="border-t border-line pt-3.5 text-[13.5px] leading-[1.6] text-muted">
              <p className="whitespace-pre-line text-ink/90">
                {displayedDescription}
              </p>

              {previewHashtags.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 font-mono text-[12px] text-accent">
                  {previewHashtags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </p>
              )}

              {needsTruncation && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="mt-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {expanded ? "Show less" : "…more"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
