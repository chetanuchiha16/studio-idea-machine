"use client";

import {
  AlertCircle,
  History,
  Loader2,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
} from "lucide-react";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { CopyButton } from "@/components/copy-button";
import { HistoryDrawer } from "@/components/history-drawer";
import { YouTubePreview } from "@/components/youtube-preview";
import {
  formatHashtagsSpaceSeparated,
  type GeneratedMetadata,
  type GenerateResponse,
  HASHTAG_COUNT,
  HISTORY_STORAGE_KEY,
  type HistoryEntry,
  KINDS,
  type KindOption,
  MAX_HISTORY_ITEMS,
  type OutputSection,
  STARTER_TOPICS,
  THEME_STORAGE_KEY,
  THUMBNAIL_COUNT,
  TITLE_COUNT,
  TITLE_MAX_LENGTH,
  TONES,
  type ToneOption,
} from "@/lib/idea-machine";

interface ApiErrorPayload {
  error?: string;
  code?: string;
}

const EMPTY_HISTORY: HistoryEntry[] = [];
const historyListeners = new Set<() => void>();
let cachedHistoryRaw: string | null | undefined;
let cachedHistorySnapshot: HistoryEntry[] = EMPTY_HISTORY;

function readHistorySnapshot(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedHistoryRaw) return cachedHistorySnapshot;
    cachedHistoryRaw = raw;
    if (!raw) {
      cachedHistorySnapshot = EMPTY_HISTORY;
      return cachedHistorySnapshot;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedHistorySnapshot = EMPTY_HISTORY;
      return cachedHistorySnapshot;
    }
    cachedHistorySnapshot = parsed
      .slice(0, MAX_HISTORY_ITEMS)
      .filter((item): item is HistoryEntry => {
        return (
          typeof item === "object" &&
          item !== null &&
          typeof item.id === "string" &&
          typeof item.topic === "string" &&
          typeof item.createdAt === "number" &&
          typeof item.output === "object" &&
          item.output !== null &&
          Array.isArray(item.output.titles) &&
          typeof item.output.description === "string" &&
          Array.isArray(item.output.hashtags) &&
          Array.isArray(item.output.thumbnails)
        );
      });
    return cachedHistorySnapshot;
  } catch {
    return EMPTY_HISTORY;
  }
}

function getServerHistorySnapshot(): HistoryEntry[] {
  return EMPTY_HISTORY;
}

function subscribeHistory(onChange: () => void): () => void {
  historyListeners.add(onChange);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === HISTORY_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    historyListeners.delete(onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeHistoryToStorage(entries: readonly HistoryEntry[]): void {
  const trimmed = entries.slice(0, MAX_HISTORY_ITEMS);
  const raw = JSON.stringify(trimmed);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, raw);
    cachedHistoryRaw = raw;
    cachedHistorySnapshot = [...trimmed];
  } catch {
    cachedHistorySnapshot = [...trimmed];
  }
  for (const listener of historyListeners) listener();
}

const themeListeners = new Set<() => void>();

function readThemeSnapshot(): "dark" | "light" {
  try {
    const attr = document.documentElement.getAttribute("data-theme");
    return attr === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function getServerThemeSnapshot(): "dark" | "light" {
  return "dark";
}

function subscribeTheme(onChange: () => void): () => void {
  themeListeners.add(onChange);
  return () => {
    themeListeners.delete(onChange);
  };
}

function setDocumentTheme(next: "dark" | "light"): void {
  document.documentElement.setAttribute("data-theme", next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  for (const listener of themeListeners) listener();
}

const noopSubscribe = () => () => {};

function getShortcutLabelSnapshot(): string {
  return /mac|iphone|ipad|ipod/i.test(navigator.userAgent) ? "⌘↵" : "Ctrl↵";
}

function getServerShortcutLabelSnapshot(): string {
  return "Ctrl↵";
}

function createEntryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function EqualizerBars({ active }: { active: boolean }) {
  const heights = ["h-[34%]", "h-[82%]", "h-[56%]", "h-full", "h-[44%]"];
  const delays = ["0s", "0.14s", "0.28s", "0.42s", "0.56s"];

  return (
    <div
      className="flex h-[22px] items-end gap-[3px]"
      aria-hidden="true"
    >
      {heights.map((heightClass, index) => (
        <span
          key={index}
          style={{ animationDelay: delays[index] }}
          className={`w-[3.5px] rounded-[2px] bg-accent ${heightClass} ${
            active ? "eq-bar-fast" : "eq-bar"
          }`}
        />
      ))}
    </div>
  );
}

interface SectionHeaderProps {
  title: string;
  meta: string;
  actions?: React.ReactNode;
  isRegenerating: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
}

function SectionHeader({
  title,
  meta,
  actions,
  isRegenerating,
  canRegenerate,
  onRegenerate,
}: SectionHeaderProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-baseline gap-2.5">
        <h2 className="font-mono text-[12px] font-medium uppercase tracking-[0.1em] text-muted">
          {title}
        </h2>
        <span className="font-mono text-[11px] text-faint tabular-nums">
          {meta}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {actions}
        <button
          type="button"
          onClick={onRegenerate}
          disabled={!canRegenerate || isRegenerating}
          aria-label={`Regenerate ${title.toLowerCase()}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-transparent px-2.5 py-1 text-[12px] font-medium text-ink transition-colors hover:border-accent active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <RefreshCw
            className={`size-3 text-muted ${isRegenerating ? "animate-spin text-accent" : ""}`}
            strokeWidth={1.7}
          />
          <span>Regenerate</span>
        </button>
      </div>
    </div>
  );
}

function SectionSkeleton({ lines }: { lines: readonly string[] }) {
  return (
    <div className="space-y-3 py-1" aria-hidden="true">
      {lines.map((widthClass, index) => (
        <div
          key={index}
          className={`h-3.5 animate-pulse rounded-md bg-line ${widthClass}`}
        />
      ))}
    </div>
  );
}

export function IdeaMachineWorkbench() {
  const [topic, setTopic] = useState("");
  const [kind, setKind] = useState<KindOption>("song");
  const [tone, setTone] = useState<ToneOption>("Cinematic");
  const [studioName, setStudioName] = useState("");
  const [output, setOutput] = useState<GeneratedMetadata | null>(null);
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0);
  const [selectedThumbnailIndex, setSelectedThumbnailIndex] = useState(0);
  const [adjustments, setAdjustments] = useState<string[]>([]);
  const [loadingSection, setLoadingSection] = useState<
    "all" | OutputSection | null
  >(null);
  const [error, setError] = useState<{
    message: string;
    section: "all" | OutputSection;
    code?: string;
  } | null>(null);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const history = useSyncExternalStore(
    subscribeHistory,
    readHistorySnapshot,
    getServerHistorySnapshot
  );
  const theme = useSyncExternalStore(
    subscribeTheme,
    readThemeSnapshot,
    getServerThemeSnapshot
  );
  const shortcutLabel = useSyncExternalStore(
    noopSubscribe,
    getShortcutLabelSnapshot,
    getServerShortcutLabelSnapshot
  );

  const topicRef = useRef<HTMLTextAreaElement>(null);

  const persistHistory = useCallback(
    (updater: (prev: HistoryEntry[]) => HistoryEntry[]) => {
      const next = updater(readHistorySnapshot()).slice(0, MAX_HISTORY_ITEMS);
      writeHistoryToStorage(next);
    },
    []
  );

  const updateActiveHistoryEntry = useCallback(
    (
      entryId: string | null,
      nextOutput: GeneratedMetadata,
      nextTitleIndex: number,
      nextThumbnailIndex: number
    ) => {
      if (!entryId) return;
      persistHistory((prev) =>
        prev.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                output: nextOutput,
                selectedTitleIndex: nextTitleIndex,
                selectedThumbnailIndex: nextThumbnailIndex,
              }
            : entry
        )
      );
    },
    [persistHistory]
  );

  const runGenerate = useCallback(
    async (section: "all" | OutputSection) => {
      const trimmedTopic = topic.trim();
      if (trimmedTopic.length < 5) {
        setError({
          message:
            "Add at least a short phrase describing your song or film topic.",
          section,
        });
        topicRef.current?.focus();
        return;
      }

      if (loadingSection !== null) return;

      setLoadingSection(section);
      setError(null);

      try {
        const selectedTitle =
          section !== "all" && output?.titles[selectedTitleIndex]
            ? output.titles[selectedTitleIndex]
            : undefined;

        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(25_000),
          body: JSON.stringify({
            topic: trimmedTopic,
            kind,
            tone,
            studioName: studioName.trim() || undefined,
            section,
            selectedTitle,
            current: section !== "all" && output ? output : undefined,
          }),
        });

        const payload = (await response.json()) as GenerateResponse &
          ApiErrorPayload;

        if (!response.ok) {
          setError({
            message:
              payload.error ??
              "Generation failed. Check your API configuration and retry.",
            section,
            code: payload.code,
          });
          return;
        }

        setAdjustments(payload.adjustments ?? []);

        if (section === "all") {
          const full = payload.data as GeneratedMetadata;
          setOutput(full);
          setSelectedTitleIndex(0);
          setSelectedThumbnailIndex(0);
          const id = createEntryId();
          setActiveEntryId(id);
          persistHistory((prev) => [
            {
              id,
              createdAt: Date.now(),
              topic: trimmedTopic,
              kind,
              tone,
              studioName: studioName.trim(),
              selectedTitleIndex: 0,
              selectedThumbnailIndex: 0,
              output: full,
            },
            ...prev,
          ]);
        } else if (output) {
          const merged: GeneratedMetadata = {
            titles: payload.data.titles ?? output.titles,
            description: payload.data.description ?? output.description,
            hashtags: payload.data.hashtags ?? output.hashtags,
            thumbnails: payload.data.thumbnails ?? output.thumbnails,
          };
          const nextTitleIndex =
            section === "titles"
              ? 0
              : Math.min(selectedTitleIndex, merged.titles.length - 1);
          const nextThumbnailIndex =
            section === "thumbnails"
              ? 0
              : Math.min(selectedThumbnailIndex, merged.thumbnails.length - 1);

          setOutput(merged);
          setSelectedTitleIndex(nextTitleIndex);
          setSelectedThumbnailIndex(nextThumbnailIndex);
          updateActiveHistoryEntry(
            activeEntryId,
            merged,
            nextTitleIndex,
            nextThumbnailIndex
          );
        }
      } catch (err) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        setError({
          message: isTimeout
            ? "Request timed out after 25s. Retry or switch GEMINI_MODEL in .env.local."
            : "Network error while contacting /api/generate. Check the server and retry.",
          section,
        });
      } finally {
        setLoadingSection(null);
      }
    },
    [
      activeEntryId,
      kind,
      loadingSection,
      output,
      persistHistory,
      selectedThumbnailIndex,
      selectedTitleIndex,
      studioName,
      tone,
      topic,
      updateActiveHistoryEntry,
    ]
  );

  const handleSelectTitle = useCallback(
    (index: number) => {
      setSelectedTitleIndex(index);
      if (output) {
        updateActiveHistoryEntry(
          activeEntryId,
          output,
          index,
          selectedThumbnailIndex
        );
      }
    },
    [activeEntryId, output, selectedThumbnailIndex, updateActiveHistoryEntry]
  );

  const handleSelectThumbnail = useCallback(
    (index: number) => {
      setSelectedThumbnailIndex(index);
      if (output) {
        updateActiveHistoryEntry(
          activeEntryId,
          output,
          selectedTitleIndex,
          index
        );
      }
    },
    [activeEntryId, output, selectedTitleIndex, updateActiveHistoryEntry]
  );

  const handleSelectHistory = useCallback((entry: HistoryEntry) => {
    setTopic(entry.topic);
    setKind(entry.kind);
    setTone(entry.tone);
    setStudioName(entry.studioName ?? "");
    setOutput(entry.output);
    setSelectedTitleIndex(
      Math.min(
        Math.max(0, entry.selectedTitleIndex),
        Math.max(0, entry.output.titles.length - 1)
      )
    );
    setSelectedThumbnailIndex(
      Math.min(
        Math.max(0, entry.selectedThumbnailIndex ?? 0),
        Math.max(0, entry.output.thumbnails.length - 1)
      )
    );
    setActiveEntryId(entry.id);
    setAdjustments([]);
    setError(null);
  }, []);

  const handleDeleteHistory = useCallback(
    (id: string) => {
      persistHistory((prev) => prev.filter((entry) => entry.id !== id));
      if (activeEntryId === id) setActiveEntryId(null);
    },
    [activeEntryId, persistHistory]
  );

  const handleClearHistory = useCallback(() => {
    persistHistory(() => []);
    setActiveEntryId(null);
  }, [persistHistory]);

  function handleTopicKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void runGenerate("all");
    }
  }

  const isBusyAll = loadingSection === "all";
  const isBusy = (section: OutputSection) =>
    isBusyAll || loadingSection === section;
  const canRegenerate = output !== null && loadingSection === null;
  const hashtagsText = output
    ? formatHashtagsSpaceSeparated(output.hashtags)
    : "";

  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="mx-auto max-w-[1220px] px-5 pb-20 pt-8 sm:px-8 sm:pt-11">
        {/* Open Editorial Header */}
        <header className="mb-10 flex flex-wrap items-start justify-between gap-6 border-b border-line pb-7">
          <div className="max-w-[540px]">
            <div className="mb-3.5">
              <EqualizerBars active={loadingSection !== null} />
            </div>
            <h1 className="font-display text-[clamp(2rem,3.6vw,2.65rem)] font-bold leading-[1.04] tracking-[-0.03em] text-ink">
              Idea Machine
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
              Drop in a song or film topic. Swap titles and thumbnail lines in
              the live YouTube preview before you publish.
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <History className="size-3.5 text-muted" strokeWidth={1.6} />
              <span>History</span>
              {history.length > 0 && (
                <span className="font-mono text-[11px] text-accent tabular-nums">
                  {history.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setDocumentTheme(theme === "dark" ? "light" : "dark")
              }
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {theme === "dark" ? (
                <Sun className="size-4" strokeWidth={1.6} />
              ) : (
                <Moon className="size-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </header>

        {/* Main Open-Canvas Layout:
            Mobile stack order: Composer -> Preview -> Results
            Desktop 2-col: Left (Composer + Results) | Right (Sticky Live Preview) */}
        <main className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_410px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_435px]">
          {/* 1. Composer (Row 1 Col 1 on desktop, 1st on mobile) */}
          <section
            aria-label="Topic composer"
            className="order-1 lg:col-start-1 lg:row-start-1"
          >
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="topic-input"
                    className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted"
                  >
                    Topic
                  </label>
                  <span className="font-mono text-[11px] text-faint tabular-nums">
                    {topic.length}/1200
                  </span>
                </div>

                <textarea
                  ref={topicRef}
                  id="topic-input"
                  value={topic}
                  onChange={(event) => {
                    setTopic(event.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={handleTopicKeyDown}
                  maxLength={1200}
                  rows={3}
                  placeholder="e.g. A synthwave track about driving through a flooded neon city at 3am"
                  className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />

                {/* Starter prompts */}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {STARTER_TOPICS.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      onClick={() => {
                        setTopic(starter.topic);
                        setKind(starter.kind);
                        setTone(starter.tone);
                        setError(null);
                      }}
                      className="rounded-full border border-line px-2.5 py-1 text-[12px] text-muted transition-colors hover:border-accent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Control Row: Song/Film + Tone + Optional Studio Name + Generate */}
              <div className="flex flex-wrap items-end gap-3.5 pt-1">
                {/* Song / Film Segmented Control */}
                <div>
                  <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                    Type
                  </span>
                  <div
                    role="group"
                    aria-label="Project type"
                    className="inline-flex overflow-hidden rounded-lg border border-line bg-surface"
                  >
                    {KINDS.map((option) => {
                      const active = kind === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setKind(option)}
                          className={`px-4 py-2 text-[14px] capitalize transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                            active
                              ? "bg-accent font-semibold text-accent-ink"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tone Select */}
                <div>
                  <label
                    htmlFor="tone-select"
                    className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.1em] text-muted"
                  >
                    Tone
                  </label>
                  <select
                    id="tone-select"
                    value={tone}
                    onChange={(event) => setTone(event.target.value as ToneOption)}
                    className="h-[38px] rounded-lg border border-line bg-surface px-3 text-[14px] text-ink transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  >
                    {TONES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Optional Studio / Channel Name */}
                <div className="min-w-[165px] flex-1">
                  <label
                    htmlFor="studio-input"
                    className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.1em] text-muted"
                  >
                    Studio / Channel{" "}
                    <span className="normal-case tracking-normal text-faint">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="studio-input"
                    type="text"
                    value={studioName}
                    onChange={(event) => setStudioName(event.target.value)}
                    maxLength={60}
                    placeholder="e.g. Hinaverse Studio"
                    className="h-[38px] w-full rounded-lg border border-line bg-surface px-3 text-[14px] text-ink placeholder:text-faint transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                {/* Generate CTA */}
                <button
                  type="button"
                  onClick={() => void runGenerate("all")}
                  disabled={loadingSection !== null}
                  className="inline-flex h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-[14px] font-semibold text-accent-ink transition-colors hover:bg-accent-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {isBusyAll ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        strokeWidth={2}
                      />
                      <span>Generating…</span>
                    </>
                  ) : (
                    <>
                      <span>Generate</span>
                      <kbd className="hidden rounded border border-accent-ink/25 px-1 py-0.5 font-mono text-[10px] leading-none text-accent-ink/75 sm:inline">
                        {shortcutLabel}
                      </kbd>
                    </>
                  )}
                </button>
              </div>

              {/* Error Banner */}
              {error && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-3 rounded-xl border border-accent/60 bg-accent-soft px-4 py-3 text-[13.5px] leading-relaxed text-ink"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    strokeWidth={1.8}
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p>{error.message}</p>
                    <button
                      type="button"
                      onClick={() => void runGenerate(error.section)}
                      disabled={loadingSection !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-bg px-2.5 py-1 text-[12px] font-medium text-ink transition-colors hover:border-accent"
                    >
                      <RotateCcw className="size-3" strokeWidth={1.7} />
                      <span>Try again</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Honest server-side adjustment notice */}
              {!error && adjustments.length > 0 && (
                <p className="font-mono text-[11px] text-faint">
                  Server normalized: {adjustments.join(" ")}
                </p>
              )}
            </div>
          </section>

          {/* 2. Live YouTube Preview (2nd on mobile, Sticky Right Col on desktop) */}
          <div className="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="lg:sticky lg:top-8">
              <YouTubePreview
                output={output}
                kind={kind}
                tone={tone}
                studioName={studioName}
                selectedTitleIndex={selectedTitleIndex}
                selectedThumbnailIndex={selectedThumbnailIndex}
                isLoading={isBusyAll}
                onSelectThumbnail={handleSelectThumbnail}
              />
            </div>
          </div>

          {/* 3. Open Editorial Results (3rd on mobile, Row 2 Col 1 on desktop) */}
          <div className="order-3 space-y-0 lg:col-start-1 lg:row-start-2" aria-live="polite">
            {/* YouTube Titles */}
            <section className="border-t border-line py-7">
              <SectionHeader
                title="YouTube Titles"
                meta={
                  output
                    ? `${output.titles.length} options · max ${TITLE_MAX_LENGTH} chars`
                    : `${TITLE_COUNT} options · xx/${TITLE_MAX_LENGTH}`
                }
                isRegenerating={isBusy("titles")}
                canRegenerate={canRegenerate}
                onRegenerate={() => void runGenerate("titles")}
              />

              {isBusy("titles") ? (
                <SectionSkeleton
                  lines={["w-11/12", "w-5/6", "w-4/5", "w-10/12", "w-3/4", "w-2/3"]}
                />
              ) : !output ? (
                <p className="text-[14px] text-faint">
                  Six varied hooks will appear here. Click any title to test it
                  inside the YouTube preview.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {output.titles.map((title, index) => {
                    const selected = index === selectedTitleIndex;
                    return (
                      <li
                        key={`${index}-${title}`}
                        className="group flex items-start justify-between gap-3 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectTitle(index)}
                          aria-pressed={selected}
                          className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-2 size-2 shrink-0 rounded-full transition-colors ${
                              selected
                                ? "bg-accent"
                                : "bg-line-strong group-hover:bg-muted"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <span
                              className={`block text-[15px] leading-snug transition-colors ${
                                selected
                                  ? "font-medium text-accent"
                                  : "text-ink group-hover:text-ink"
                              }`}
                            >
                              {title}
                            </span>
                            <span className="mt-1 inline-block font-mono text-[11px] text-faint tabular-nums">
                              {title.length}/{TITLE_MAX_LENGTH}
                              {selected ? " · In preview" : ""}
                            </span>
                          </div>
                        </button>

                        <CopyButton
                          text={title}
                          ariaLabel={`Copy title: ${title}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Thumbnail Text */}
            <section className="border-t border-line py-7">
              <SectionHeader
                title="Thumbnail Text"
                meta={
                  output
                    ? `${output.thumbnails.length} overlays · uppercase`
                    : `${THUMBNAIL_COUNT} overlays · 2–4 words`
                }
                isRegenerating={isBusy("thumbnails")}
                canRegenerate={canRegenerate}
                onRegenerate={() => void runGenerate("thumbnails")}
              />

              {isBusy("thumbnails") ? (
                <div className="grid gap-2.5 sm:grid-cols-3" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-xl bg-line"
                    />
                  ))}
                </div>
              ) : !output ? (
                <p className="text-[14px] text-faint">
                  Three punchy 2–4 word uppercase lines ready to drop on a 16:9
                  frame.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {output.thumbnails.map((phrase, index) => {
                    const selected = index === selectedThumbnailIndex;
                    return (
                      <div
                        key={`${index}-${phrase}`}
                        className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-colors ${
                          selected
                            ? "border-accent bg-accent-soft"
                            : "border-line bg-surface/60 hover:border-line-strong"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectThumbnail(index)}
                          aria-pressed={selected}
                          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <span className="font-display text-[15px] font-bold uppercase leading-tight tracking-[-0.01em] text-ink">
                            {phrase}
                          </span>
                        </button>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-faint">
                            {selected ? "In preview" : `Frame 0${index + 1}`}
                          </span>
                          <CopyButton
                            text={phrase}
                            ariaLabel={`Copy thumbnail text: ${phrase}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Description */}
            <section className="border-t border-line py-7">
              <SectionHeader
                title="Description"
                meta={
                  output
                    ? `${output.description.length} chars`
                    : "Hook · About"
                }
                actions={
                  <CopyButton
                    text={output?.description ?? ""}
                    ariaLabel="Copy description"
                    disabled={!output}
                  />
                }
                isRegenerating={isBusy("description")}
                canRegenerate={canRegenerate}
                onRegenerate={() => void runGenerate("description")}
              />

              {isBusy("description") ? (
                <SectionSkeleton
                  lines={["w-11/12", "w-full", "w-10/12", "w-4/5", "w-1/2"]}
                />
              ) : !output ? (
                <p className="text-[14px] text-faint">
                  A ready-to-paste description with hook and context. Add a
                  studio name to append a credits line automatically.
                </p>
              ) : (
                <p className="max-w-[68ch] whitespace-pre-wrap text-[15px] leading-[1.68] text-ink/92">
                  {output.description}
                </p>
              )}
            </section>

            {/* Hashtags */}
            <section className="border-t border-line py-7">
              <SectionHeader
                title="Hashtags"
                meta={
                  output
                    ? `${output.hashtags.length} tags · space-separated`
                    : `${HASHTAG_COUNT} tags`
                }
                actions={
                  <CopyButton
                    text={hashtagsText}
                    label="Copy"
                    ariaLabel="Copy all hashtags space-separated"
                    disabled={!hashtagsText}
                  />
                }
                isRegenerating={isBusy("hashtags")}
                canRegenerate={canRegenerate}
                onRegenerate={() => void runGenerate("hashtags")}
              />

              {isBusy("hashtags") ? (
                <div className="flex flex-wrap gap-2" aria-hidden="true">
                  {[88, 108, 76, 120, 94, 82, 112, 92, 102, 80].map((w, i) => (
                    <div
                      key={i}
                      style={{ width: `${w}px` }}
                      className="h-8 animate-pulse rounded-full bg-line"
                    />
                  ))}
                </div>
              ) : !output ? (
                <p className="text-[14px] text-faint">
                  Ten validated #hashtags mixing broad genre and niche topic
                  terms.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {output.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-line px-3 py-1 font-mono text-[13px] text-accent"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <p className="border-t border-line pt-6 text-[13px] text-faint">
              Built for the studio. Click any title or thumbnail overlay to test
              it in the live preview, and regenerate any block on its own.
            </p>
          </div>
        </main>
      </div>

      <HistoryDrawer
        open={historyOpen}
        entries={history}
        activeEntryId={activeEntryId}
        onClose={() => setHistoryOpen(false)}
        onSelect={handleSelectHistory}
        onDelete={handleDeleteHistory}
        onClearAll={handleClearHistory}
      />
    </div>
  );
}
