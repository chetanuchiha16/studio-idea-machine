"use client";

import { Clock, Trash2, X } from "lucide-react";
import { useEffect } from "react";
import { formatRelativeTime, type HistoryEntry } from "@/lib/idea-machine";

interface HistoryDrawerProps {
  open: boolean;
  entries: readonly HistoryEntry[];
  activeEntryId: string | null;
  onClose: () => void;
  onSelect: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryDrawer({
  open,
  entries,
  activeEntryId,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved releases"
    >
      <button
        type="button"
        aria-label="Close history drawer"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      <aside className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-line bg-bg shadow-studio">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-6">
          <div className="flex items-center gap-2.5">
            <Clock className="size-4 text-accent" strokeWidth={1.6} />
            <h2 className="font-display text-[15px] font-semibold text-ink">
              History
            </h2>
            <span className="font-mono text-[12px] text-faint tabular-nums">
              {entries.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg border border-line px-2.5 py-1 text-[12px] text-muted transition-colors hover:border-accent hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <X className="size-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {entries.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center gap-2 px-6 text-center">
              <p className="font-display text-[15px] font-medium text-ink">
                No saved releases yet
              </p>
              <p className="text-[13px] leading-relaxed text-muted">
                Every generated YouTube package is saved locally in your browser
                so you can revisit and swap previews anytime.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {entries.map((entry) => {
                const isActive = entry.id === activeEntryId;
                const primaryTitle =
                  entry.output.titles[entry.selectedTitleIndex] ??
                  entry.output.titles[0] ??
                  entry.topic;

                return (
                  <li key={entry.id} className="group relative py-3.5 pr-9">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(entry);
                        onClose();
                      }}
                      className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                    >
                      <div className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                        <span
                          className={isActive ? "text-accent" : "text-muted"}
                        >
                          {entry.kind}
                        </span>
                        <span aria-hidden="true">/</span>
                        <span>{entry.tone}</span>
                        <span className="ml-auto tabular-nums text-faint">
                          {formatRelativeTime(entry.createdAt)}
                        </span>
                      </div>

                      <p
                        className={`line-clamp-1 font-display text-[15px] font-medium ${
                          isActive ? "text-accent" : "text-ink"
                        }`}
                      >
                        {primaryTitle}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">
                        {entry.topic}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(entry.id);
                      }}
                      aria-label={`Delete run "${primaryTitle}"`}
                      title="Delete run"
                      className="absolute right-0 top-3.5 inline-flex size-7 items-center justify-center rounded-lg text-faint opacity-70 transition-all hover:bg-surface hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.6} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
