# Idea Machine

Drop in a song or film topic. Get YouTube titles, thumbnail text, a description, and hashtags — and preview them in a live 16:9 YouTube card before you publish.

![Idea Machine demo — generate YouTube metadata, swap titles and thumbnail text in the live preview, and browse history](./docs/media/demo.gif)

## Features

- **Live YouTube Preview** — Click any of the 6 generated titles or 3 uppercase thumbnail overlays to swap them live inside a styled 16:9 watch card with an expandable description (`…more` / `Show less`).
- **Studio Controls** — `Song` / `Film` toggle, 5 tones (`Cinematic`, `Dark`, `Playful`, `Emotional`, `Hype`), optional Studio / Channel name (appends `Created by <name>` on the server when provided), starter topics, and `Ctrl↵` / `⌘↵` keyboard shortcut.
- **Strict Server-Side Validation** — Normalizes and enforces exact counts (`6` unique titles truncated at word boundaries to `≤ 70` chars, `10` unique `#`-prefixed hashtags, `3` uppercase thumbnail overlays) so every `xx/70` counter stays honest.
- **Per-Block Regenerate & One-Click Copy** — Refresh Titles, Thumbnail Text, Description, or Hashtags independently without overwriting the rest. Hashtags copy space-separated for direct YouTube paste.
- **Local History Drawer** — Saves up to 25 recent packages in browser `localStorage` with restore, delete, and clear actions.
- **Dark & Light Themes** — Obsidian dark mode (`#ff7a3d` tungsten accent) and paper light mode (`#d9480f`), persisted across reloads with a no-flash init script.

## Screenshots

| Dark Mode | Light Mode |
| --- | --- |
| ![Idea Machine dark mode workbench](./docs/media/workbench.png) | ![Idea Machine light mode workbench](./docs/media/workbench-light.png) |

<details>
<summary>History drawer</summary>

![Idea Machine slide-over history drawer](./docs/media/history.png)

</details>

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Add your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```env
   GEMINI_API_KEY=your_api_key_here
   # Optional overrides:
   # GEMINI_MODEL=gemini-3.5-flash-lite
   # GEMINI_THINKING_LEVEL=low
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## API & Validation

`POST /api/generate` calls Gemini via the `@google/genai` Interactions API (`store: false`, `retries: { strategy: "none" }`, `20s` timeout) using `response_format` JSON schema output, then validates and normalizes the response in [idea-machine.ts](src/lib/idea-machine.ts).

| Env var | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(required)* | Server-side Gemini Developer API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Fast zero-thinking model default |
| `GEMINI_THINKING_LEVEL` | unset for `flash-lite`, `minimal` for `helium`, `low` otherwise | Optional thinking depth override |

## Project Structure

```text
src/
  app/
    api/generate/route.ts   # Gemini Interactions API route + error mapping
    globals.css             # Tailwind v4 dark/light theme tokens + equalizer keyframes
    layout.tsx              # Space Grotesk, Inter, IBM Plex Mono + theme init script
    page.tsx                # Renders IdeaMachineWorkbench
  components/
    copy-button.tsx         # Accessible clipboard copy button with fallback
    history-drawer.tsx      # Slide-over localStorage history drawer
    idea-machine-workbench.tsx
    youtube-preview.tsx     # Live 16:9 watch card preview
  lib/
    idea-machine.ts         # Shared constants, Zod schemas, normalizers & validators
docs/
  media/                    # README screenshots and demo GIF
```

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run build` — Build for production
- `npm run start` — Run production build
- `npm run lint` — Run ESLint

## Tech Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · TypeScript · Zod v4 · `lucide-react` · `@google/genai`
