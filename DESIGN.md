# DESIGN.md — The Idea Machine (Linear Instruments Aesthetic)

## Overview
A quiet, precision dark-mode studio workbench for generating YouTube metadata (Titles, Description, Tags, Thumbnail Text). Inspired by Linear's "instruments after midnight" aesthetic—single-screen app, NOT a marketing landing page.

## Colors
- Canvas (`--color-canvas`): `#08090a` (continuous page background)
- Instrument Casing (`--color-frame`): `#101112` (outer workbench shell)
- Raised Panel (`--color-panel`): `#0f1011` (output cards)
- Soft Glass (`--color-soft-wash`): `rgba(255, 255, 255, 0.05)` (secondary pills, inputs)
- Heading Text (`--color-heading`): `#f7f8f8`
- Body / Silver (`--color-body`): `#d0d6e0`
- Muted / Slate (`--color-muted`): `#8a8f98`
- Faint / Graphite (`--color-faint`): `#62666d` (character counts, mono labels)
- Primary Action Pill (`--color-button`): `#e5e5e6` fill with `#08090a` text (hover: `#ffffff`)
- Panel Edge (`--color-panel-edge`): `0.5px solid rgba(255, 255, 255, 0.12)`
- Structural Rule (`--color-rule`): `#23252a` (subtle dividers)

## Typography
- **UI & Headings:** `Inter Variable` (OpenType `"cv01", "ss03"`) — weights `400` and `510` (never heavy bold 700/800).
- **Technical Metadata:** `IBM Plex Mono` (`400`, `12px`, uppercase) — used strictly for character counts (e.g., `52/60`), card labels, keyboard shortcuts (`⌘↵`), and tags.

## Geometry & Motion
- **Radius:** `9999px` (pill) for all buttons, selectors, and tag chips; `12px` for panels and instrument casing; `8px` for inputs.
- **Shadow:** Subtle lift only (`rgba(0, 0, 0, 0.25) 0px 2px 32px 0px`). No neon/purple glows.
- **Motion:** Active button press scales to `0.97`; surface hover transitions `0.2s ease-out`.

## Layout (Single-Screen Workbench)
1. **Top Bar (56px):** Minimal brand mark + `The Idea Machine` on left; compact `History` drawer toggle pill on right. `border-bottom: 1px solid rgba(255,255,255,0.08)`.
2. **Main Stage (2-column inside `#101112` casing, `1px solid rgba(255,255,255,0.08)`):**
   - **Left Rail (35%):** Brief textarea, Format pill selector (`Music Mix`, `AI Short Film`, `Devlog`, `Tutorial`), Vibe pill selector (`Moody`, `High-Energy`, `Minimal`, `Click-Worthy`), primary `#e5e5e6` **Generate** pill button.
   - **Right Canvas (65%):** 4 raised `#0f1011` panels with Copy + Regenerate icons:
     1. **Titles** (3–5 clickable hooks with mono char count `xx/60`)
     2. **Description** (ready-to-paste block)
     3. **Tags** (removable pill chips + Copy all as CSV)
     4. **Thumbnail Text** (bold 2–4 word previews inside a dark 16:9 frame)

## Strict Exclusions
- No marketing hero, pricing tiers, proof cards, FAQs, wireframe SVGs, or 6-column footer.
- No default purple/blue AI gradients.
