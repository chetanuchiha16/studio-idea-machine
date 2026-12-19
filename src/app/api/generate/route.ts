import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  type GenerateRequest,
  generateRequestSchema,
  HASHTAG_COUNT,
  normalizeAndValidateOutput,
  THUMBNAIL_COUNT,
  TITLE_COUNT,
  TITLE_MAX_LENGTH,
} from "@/lib/idea-machine";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 20_000;

const SYSTEM_INSTRUCTION = [
  "You are a sharp YouTube packaging editor for an independent film and music studio.",
  "Write grounded, evocative, human-sounding metadata tailored to the requested format (song or film) and tone.",
  "Avoid generic AI clichés (e.g., unleash, dive into, game-changer, embark, elevate, realm, tapestry).",
  "Follow exact item counts and character limits strictly. Return only valid JSON matching the schema.",
].join(" ");

const JSON_SCHEMAS = {
  all: {
    type: "object",
    properties: {
      titles: {
        type: "array",
        items: { type: "string" },
        minItems: TITLE_COUNT,
        maxItems: TITLE_COUNT,
      },
      description: { type: "string" },
      hashtags: {
        type: "array",
        items: { type: "string" },
        minItems: HASHTAG_COUNT,
        maxItems: HASHTAG_COUNT,
      },
      thumbnails: {
        type: "array",
        items: { type: "string" },
        minItems: THUMBNAIL_COUNT,
        maxItems: THUMBNAIL_COUNT,
      },
    },
    required: ["titles", "description", "hashtags", "thumbnails"],
  },
  titles: {
    type: "object",
    properties: {
      titles: {
        type: "array",
        items: { type: "string" },
        minItems: TITLE_COUNT,
        maxItems: TITLE_COUNT,
      },
    },
    required: ["titles"],
  },
  description: {
    type: "object",
    properties: {
      description: { type: "string" },
    },
    required: ["description"],
  },
  hashtags: {
    type: "object",
    properties: {
      hashtags: {
        type: "array",
        items: { type: "string" },
        minItems: HASHTAG_COUNT,
        maxItems: HASHTAG_COUNT,
      },
    },
    required: ["hashtags"],
  },
  thumbnails: {
    type: "object",
    properties: {
      thumbnails: {
        type: "array",
        items: { type: "string" },
        minItems: THUMBNAIL_COUNT,
        maxItems: THUMBNAIL_COUNT,
      },
    },
    required: ["thumbnails"],
  },
} as const;

function buildPrompt(input: GenerateRequest): string {
  const { topic, kind, tone, studioName, section, selectedTitle, current } =
    input;

  const baseContext = [
    `Format: ${kind}`,
    `Tone: ${tone}`,
    `Topic: ${topic}`,
  ];

  if (studioName) {
    baseContext.push(`Studio / Channel Name: ${studioName}`);
  }
  if (selectedTitle) {
    baseContext.push(`Selected YouTube title: "${selectedTitle}"`);
  }

  const rules = {
    titles: `titles: Return EXACTLY ${TITLE_COUNT} distinct YouTube titles. Every title must be under ${TITLE_MAX_LENGTH} characters (aim for 42–65 chars). Vary the angles: curiosity, mood, genre, hook, story, and punchy short. No surrounding quotes, no clickbait lies.`,
    description: `description: Return a ready-to-paste YouTube description with a 2–3 sentence hook, a blank line, then a short about paragraph describing the ${kind}. Do NOT include hashtags and do NOT invent any credits line or studio name.`,
    hashtags: `hashtags: Return EXACTLY ${HASHTAG_COUNT} distinct YouTube hashtags. Every item must start with #, contain no spaces, and mix broad genre/format terms with niche topic terms.`,
    thumbnails: `thumbnails: Return EXACTLY ${THUMBNAIL_COUNT} distinct thumbnail text overlays. Strictly 2 to 4 words each, ALL UPPERCASE, built to read instantly over a dark 16:9 image. No trailing punctuation.`,
  };

  if (section === "all") {
    return [
      ...baseContext,
      "",
      "Generate a complete YouTube release package:",
      `- ${rules.titles}`,
      `- ${rules.description}`,
      `- ${rules.hashtags}`,
      `- ${rules.thumbnails}`,
    ].join("\n");
  }

  const lines = [...baseContext, ""];

  if (section === "titles" && current?.titles?.length) {
    lines.push(
      `Previous titles (offer fresh angles, do not repeat):\n- ${current.titles.join("\n- ")}`,
      ""
    );
  } else if (section === "description" && current?.description) {
    lines.push(
      "Write a fresh, differently phrased alternative to the previous description while keeping the tone and topic.",
      ""
    );
  } else if (section === "hashtags" && current?.hashtags?.length) {
    lines.push(
      `Previous hashtags (return fresh variations): ${current.hashtags.join(" ")}`,
      ""
    );
  } else if (section === "thumbnails" && current?.thumbnails?.length) {
    lines.push(
      `Previous thumbnail lines (do not repeat): ${current.thumbnails.join(" | ")}`,
      ""
    );
  }

  lines.push(`Regenerate ONLY this section:\n- ${rules[section]}`);
  return lines.join("\n");
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const value = (error as { status: unknown }).status;
    if (typeof value === "number" && value >= 400 && value < 600) {
      return value;
    }
  }
  return undefined;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is missing. Add GEMINI_API_KEY=your_key to .env.local and restart the dev server.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsedRequest = generateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    const firstIssue =
      parsedRequest.error.issues[0]?.message ?? "Invalid generation request.";
    return NextResponse.json(
      { error: firstIssue, code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  const payload = parsedRequest.data;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const isLiteModel = /flash-lite/i.test(model);
  const explicitThinking = process.env.GEMINI_THINKING_LEVEL?.trim();
  const thinkingLevel =
    explicitThinking ||
    (isLiteModel ? undefined : model.includes("helium") ? "minimal" : "low");
  const startedAt = Date.now();

  try {
    const ai = new GoogleGenAI({ apiKey });
    const generationConfig: Record<string, unknown> = {
      max_output_tokens: 2048,
    };
    if (thinkingLevel) {
      generationConfig.thinking_level = thinkingLevel;
      generationConfig.thinking_summaries = "none";
    }

    const interaction = await ai.interactions.create(
      {
        model,
        system_instruction: SYSTEM_INSTRUCTION,
        input: buildPrompt(payload),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: JSON_SCHEMAS[payload.section],
        },
        generation_config: generationConfig,
        automatic_continuation: false,
        store: false,
      },
      {
        timeout_ms: REQUEST_TIMEOUT_MS,
        retries: { strategy: "none" },
      }
    );

    const elapsedMs = Date.now() - startedAt;
    console.info(
      `[idea-machine] model=${model} thinking=${thinkingLevel ?? "default"} section=${payload.section} ok in ${elapsedMs}ms`
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return NextResponse.json(
        {
          error: "Gemini returned an empty response. Try generating again.",
          code: "EMPTY_RESPONSE",
        },
        { status: 502 }
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          error: "Gemini returned malformed JSON. Try generating again.",
          code: "INVALID_MODEL_OUTPUT",
        },
        { status: 502 }
      );
    }

    const validated = normalizeAndValidateOutput(payload.section, json);
    if (!validated.ok) {
      console.warn(
        `[idea-machine] validation failed section=${payload.section}: ${validated.error}`
      );
      return NextResponse.json(
        {
          error: validated.error,
          code: "SCHEMA_MISMATCH",
        },
        { status: 502 }
      );
    }

    if (
      payload.studioName &&
      typeof validated.data.description === "string" &&
      !validated.data.description
        .toLowerCase()
        .includes(payload.studioName.toLowerCase())
    ) {
      validated.data.description = `${validated.data.description.trimEnd()}\n\nCreated by ${payload.studioName}`;
    }

    return NextResponse.json({
      section: payload.section,
      data: validated.data,
      model,
      adjustments: validated.adjustments,
    });
  } catch (error) {
    const status = getHttpStatus(error);
    const rawMessage =
      error instanceof Error ? error.message : "Unknown upstream error.";
    const elapsedMs = Date.now() - startedAt;

    console.warn(
      `[idea-machine] model=${model} thinking=${thinkingLevel ?? "default"} section=${payload.section} failed status=${status ?? "none"} in ${elapsedMs}ms: ${rawMessage}`
    );

    if (
      status === 408 ||
      status === 504 ||
      /timeout|timed out|abort/i.test(rawMessage)
    ) {
      return NextResponse.json(
        {
          error: `Gemini timed out after ${Math.round(REQUEST_TIMEOUT_MS / 1000)}s using "${model}". Retry, or switch GEMINI_MODEL in .env.local.`,
          code: "TIMEOUT",
        },
        { status: 504 }
      );
    }

    if (status === 401 || status === 403 || /api key/i.test(rawMessage)) {
      return NextResponse.json(
        {
          error:
            "Gemini rejected GEMINI_API_KEY. Verify the key in .env.local and restart the dev server.",
          code: "AUTH_ERROR",
        },
        { status: 401 }
      );
    }

    if (status === 404 || /model.*not found/i.test(rawMessage)) {
      return NextResponse.json(
        {
          error: `Model "${model}" was not found. Check GEMINI_MODEL in .env.local or remove it to use ${DEFAULT_MODEL}.`,
          code: "MODEL_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    if (status === 429 || /quota|rate limit/i.test(rawMessage)) {
      const retryHint = rawMessage.match(/Please retry in [^.\n]+/i)?.[0];
      return NextResponse.json(
        {
          error: `Rate limit reached for "${model}".${retryHint ? ` ${retryHint}.` : " Wait a moment and retry."} You can also switch GEMINI_MODEL in .env.local.`,
          code: "RATE_LIMIT",
        },
        { status: 429 }
      );
    }

    if (status === 503 || /high demand|overloaded|unavailable/i.test(rawMessage)) {
      return NextResponse.json(
        {
          error: `Model "${model}" is temporarily overloaded (503). Retry shortly or try another GEMINI_MODEL in .env.local.`,
          code: "SERVICE_UNAVAILABLE",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error: `Gemini request failed: ${rawMessage}`,
        code: "UPSTREAM_ERROR",
      },
      { status: 502 }
    );
  }
}
