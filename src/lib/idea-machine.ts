import { z } from "zod";

export const KINDS = ["song", "film"] as const;
export type KindOption = (typeof KINDS)[number];

export const TONES = [
  "Cinematic",
  "Dark",
  "Playful",
  "Emotional",
  "Hype",
] as const;
export type ToneOption = (typeof TONES)[number];

export const SECTIONS = [
  "titles",
  "description",
  "hashtags",
  "thumbnails",
] as const;
export type OutputSection = (typeof SECTIONS)[number];

export const TITLE_COUNT = 6;
export const TITLE_MAX_LENGTH = 70;
export const HASHTAG_COUNT = 10;
export const THUMBNAIL_COUNT = 3;
export const THUMBNAIL_MAX_LENGTH = 36;

export interface StarterTopic {
  label: string;
  topic: string;
  kind: KindOption;
  tone: ToneOption;
}

export const STARTER_TOPICS: readonly StarterTopic[] = [
  {
    label: "Flooded neon synthwave",
    topic:
      "A synthwave track about driving through a flooded neon city at 3am with analog basslines and rain hitting the windshield.",
    kind: "song",
    tone: "Dark",
  },
  {
    label: "Tidal moon lighthouse",
    topic:
      "A 4-minute AI short film about a lone lighthouse keeper on a tidal moon receiving a radio signal from a ship that vanished forty years ago.",
    kind: "film",
    tone: "Cinematic",
  },
  {
    label: "Rainy rooftop ballad",
    topic:
      "A stripped-back piano and vocal song about forgiving someone you will never meet again while watching sunrise from an empty rooftop.",
    kind: "song",
    tone: "Emotional",
  },
];

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty.")
  .max(TITLE_MAX_LENGTH, `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`);

export const titlesArraySchema = z
  .array(titleSchema)
  .length(TITLE_COUNT, `Expected exactly ${TITLE_COUNT} titles.`);

export const descriptionSchema = z
  .string()
  .trim()
  .min(1, "Description cannot be empty.")
  .max(3000, "Description is too long.");

export const hashtagSchema = z
  .string()
  .trim()
  .regex(/^#[^\s#]+$/, "Each hashtag must start with # and contain no spaces.")
  .max(40, "Hashtag is too long.");

export const hashtagsArraySchema = z
  .array(hashtagSchema)
  .length(HASHTAG_COUNT, `Expected exactly ${HASHTAG_COUNT} hashtags.`);

export const thumbnailSchema = z
  .string()
  .trim()
  .min(1, "Thumbnail text cannot be empty.")
  .max(
    THUMBNAIL_MAX_LENGTH,
    `Thumbnail text must be ${THUMBNAIL_MAX_LENGTH} characters or fewer.`
  )
  .refine(
    (value) => value === value.toUpperCase(),
    "Thumbnail text must be uppercase."
  );

export const thumbnailsArraySchema = z
  .array(thumbnailSchema)
  .length(THUMBNAIL_COUNT, `Expected exactly ${THUMBNAIL_COUNT} thumbnail options.`);

export const generatedMetadataSchema = z.object({
  titles: titlesArraySchema,
  description: descriptionSchema,
  hashtags: hashtagsArraySchema,
  thumbnails: thumbnailsArraySchema,
});

export type GeneratedMetadata = z.infer<typeof generatedMetadataSchema>;

export const generateRequestSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(5, "Enter at least a short phrase describing your song or film topic.")
    .max(1200, "Keep the topic under 1,200 characters."),
  kind: z.enum(KINDS),
  tone: z.enum(TONES),
  studioName: z.string().trim().max(60).optional(),
  section: z.enum(["all", ...SECTIONS]).default("all"),
  selectedTitle: z.string().trim().max(120).optional(),
  current: generatedMetadataSchema.partial().optional(),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;

export interface GenerateResponse {
  section: "all" | OutputSection;
  data: Partial<GeneratedMetadata>;
  model: string;
  adjustments?: string[];
}

export interface HistoryEntry {
  id: string;
  createdAt: number;
  topic: string;
  kind: KindOption;
  tone: ToneOption;
  studioName: string;
  selectedTitleIndex: number;
  selectedThumbnailIndex: number;
  output: GeneratedMetadata;
}

export const HISTORY_STORAGE_KEY = "idea-machine:history:v2";
export const THEME_STORAGE_KEY = "idea-machine:theme";
export const MAX_HISTORY_ITEMS = 25;

/**
 * Truncates text cleanly on a word boundary so it never exceeds maxLength.
 */
export function truncateAtWord(raw: string, maxLength: number): string {
  const clean = raw.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLength) return clean;

  const slice = clean.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(" ");
  const candidate = lastSpace > maxLength * 0.55 ? slice.slice(0, lastSpace) : slice;
  return candidate.replace(/[\s\-–—:,;.|]+$/g, "").trim();
}

export function normalizeTitle(raw: string): {
  value: string;
  truncated: boolean;
} {
  const unquoted = raw
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/\s+/g, " ");
  if (unquoted.length <= TITLE_MAX_LENGTH) {
    return { value: unquoted, truncated: false };
  }
  return {
    value: truncateAtWord(unquoted, TITLE_MAX_LENGTH),
    truncated: true,
  };
}

export function normalizeHashtag(raw: string): string {
  const stripped = raw
    .trim()
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9_]+/g, "");
  if (!stripped) return "";
  return `#${stripped}`.slice(0, 40);
}

export function normalizeThumbnailText(raw: string): {
  value: string;
  truncated: boolean;
} {
  const cleaned = raw
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .toUpperCase();
  if (cleaned.length <= THUMBNAIL_MAX_LENGTH) {
    return { value: cleaned, truncated: false };
  }
  return {
    value: truncateAtWord(cleaned, THUMBNAIL_MAX_LENGTH),
    truncated: true,
  };
}

export function normalizeAndValidateOutput(
  section: "all" | OutputSection,
  raw: unknown
):
  | { ok: true; data: Partial<GeneratedMetadata>; adjustments: string[] }
  | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "Model output was not a JSON object." };
  }

  const record = raw as Record<string, unknown>;
  const adjustments: string[] = [];
  const normalized: Record<string, unknown> = {};

  if (section === "all" || section === "titles") {
    if (!Array.isArray(record.titles)) {
      return { ok: false, error: "Model output is missing the titles array." };
    }
    const seen = new Set<string>();
    const titles: string[] = [];
    let truncatedCount = 0;

    for (const item of record.titles) {
      if (typeof item !== "string") continue;
      const { value, truncated } = normalizeTitle(item);
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (truncated) truncatedCount += 1;
      titles.push(value);
    }

    if (titles.length !== TITLE_COUNT) {
      return {
        ok: false,
        error: `Expected ${TITLE_COUNT} unique titles, got ${titles.length}. Please regenerate.`,
      };
    }
    if (truncatedCount > 0) {
      adjustments.push(
        `Trimmed ${truncatedCount} title${truncatedCount === 1 ? "" : "s"} to ${TITLE_MAX_LENGTH} characters.`
      );
    }
    normalized.titles = titles;
  }

  if (section === "all" || section === "description") {
    if (typeof record.description !== "string" || !record.description.trim()) {
      return {
        ok: false,
        error: "Model output is missing a valid description.",
      };
    }
    normalized.description = record.description.trim();
  }

  if (section === "all" || section === "hashtags") {
    if (!Array.isArray(record.hashtags)) {
      return { ok: false, error: "Model output is missing the hashtags array." };
    }
    const seen = new Set<string>();
    const hashtags: string[] = [];
    let prefixedCount = 0;

    for (const item of record.hashtags) {
      if (typeof item !== "string") continue;
      const rawTrimmed = item.trim();
      const value = normalizeHashtag(rawTrimmed);
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (!rawTrimmed.startsWith("#")) prefixedCount += 1;
      hashtags.push(value);
    }

    if (hashtags.length !== HASHTAG_COUNT) {
      return {
        ok: false,
        error: `Expected ${HASHTAG_COUNT} unique hashtags, got ${hashtags.length}. Please regenerate.`,
      };
    }
    if (prefixedCount > 0) {
      adjustments.push(
        `Added missing # prefix to ${prefixedCount} hashtag${prefixedCount === 1 ? "" : "s"}.`
      );
    }
    normalized.hashtags = hashtags;
  }

  if (section === "all" || section === "thumbnails") {
    if (!Array.isArray(record.thumbnails)) {
      return {
        ok: false,
        error: "Model output is missing the thumbnails array.",
      };
    }
    const seen = new Set<string>();
    const thumbnails: string[] = [];
    let adjustedCaseCount = 0;

    for (const item of record.thumbnails) {
      if (typeof item !== "string") continue;
      const { value, truncated } = normalizeThumbnailText(item);
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (item.trim() !== item.trim().toUpperCase() || truncated) {
        adjustedCaseCount += 1;
      }
      thumbnails.push(value);
    }

    if (thumbnails.length !== THUMBNAIL_COUNT) {
      return {
        ok: false,
        error: `Expected ${THUMBNAIL_COUNT} unique thumbnail texts, got ${thumbnails.length}. Please regenerate.`,
      };
    }
    if (adjustedCaseCount > 0) {
      adjustments.push(
        `Normalized ${adjustedCaseCount} thumbnail line${adjustedCaseCount === 1 ? "" : "s"} to uppercase.`
      );
    }
    normalized.thumbnails = thumbnails;
  }

  const schemaMap = {
    all: generatedMetadataSchema,
    titles: z.object({ titles: titlesArraySchema }),
    description: z.object({ description: descriptionSchema }),
    hashtags: z.object({ hashtags: hashtagsArraySchema }),
    thumbnails: z.object({ thumbnails: thumbnailsArraySchema }),
  } as const;

  const parsed = schemaMap[section].safeParse(normalized);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Model output failed strict validation.",
    };
  }

  return { ok: true, data: parsed.data, adjustments };
}

export function formatHashtagsSpaceSeparated(hashtags: readonly string[]): string {
  return hashtags.map((tag) => normalizeHashtag(tag)).filter(Boolean).join(" ");
}

export function formatRelativeTime(timestamp: number): string {
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
