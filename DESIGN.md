# DESIGN.md: Daily Five

Direction: **bento grid + restrained glass**. Quiet, focused, a bit like Obsidian and Granola. Information-dense tiles, calm surfaces, very little decoration. Dark-first, with a light theme that follows `prefers-color-scheme`.

## Tokens (define as CSS variables in `src/styles/tokens.css`)

### Dark (default)
| Token | Value |
|---|---|
| `--bg` | `#0B0D12` |
| `--surface` | `rgba(255,255,255,0.05)` |
| `--surface-strong` | `rgba(255,255,255,0.08)` |
| `--border` | `rgba(255,255,255,0.10)` |
| `--text` | `#ECEEF3` |
| `--text-muted` | `#9AA1B2` |
| `--accent` | `#8B8CFF` |
| `--done` | `#5EEAD4` |
| `--moved` | `#F5B461` |
| `--dropped` | `#F0788A` |

### Light (`prefers-color-scheme: light`)
| Token | Value |
|---|---|
| `--bg` | `#F4F5F8` |
| `--surface` | `rgba(255,255,255,0.72)` |
| `--surface-strong` | `rgba(255,255,255,0.9)` |
| `--border` | `rgba(15,18,30,0.10)` |
| `--text` | `#14161C` |
| `--text-muted` | `#5A6072` |
| `--accent` | `#4F50E6` |
| `--done` | `#0B7A6D` |
| `--moved` | `#9A5B00` |
| `--dropped` | `#B3264A` |

Text must reach 4.5:1 contrast against its surface in both themes. Adjust a value if a check fails, and keep the token names.

### Type
- UI font: Geist (variable). Numerals, dates, and small labels: Geist Mono. Self-host via `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`. If a package is unavailable, use a comparable self-hosted variable pair, never a CDN.
- Scale: 12 / 14 / 16 / 20 / 28 / 40 px. Body is 14 or 16. Use tabular numerals for counts and dates.
- Headings are medium weight with slightly tight tracking. No all-caps blocks longer than one short label.

### Shape and space
- 4px spacing base. Tile radius 20px. Control radius 12px. Chips are fully rounded.
- Tile padding 20px on desktop, 16px on mobile. Gap between tiles 12px.

## Glass rules
- Glass means: `--surface` fill, `backdrop-filter: blur(20px) saturate(1.3)`, 1px `--border`, and a faint 1px top highlight (`inset 0 1px 0 rgba(255,255,255,0.06)` in dark).
- Use glass only on tiles, the command palette, and dialogs. Never put paragraphs of body text directly over a busy backdrop.
- Page background: `--bg` plus at most two very soft radial glows (accent at ≤12% opacity). No gradient text. No neon glow.
- Provide solid fallbacks: `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)` both switch tiles to an opaque `--surface-strong` over `--bg`.

## Layout: bento
- App shell: slim left rail on desktop (Today, History, Goals, Weekly, command-palette hint), bottom tab bar on mobile.
- Today is a bento grid: 12 columns desktop, 6 tablet, 1 mobile. Tiles differ in size on purpose, and the size reflects importance. Use at most three tile sizes on a screen.
- Today tiles: **summary** (date, done/total, a simple progress ring), **mini heatmap** (last 8 weeks), **review/weekly prompt** (only when due), and **one tile per goal**. Goal tiles are equal in importance and sit in a consistent arrangement. They must not jump in size when a goal is expanded. Expansion happens inside the tile or in a side sheet.
- Max content width 1200px. Everything works at 390px, 768px, and 1280px.

## Components and states
- Every interactive element has default, hover, `focus-visible` (2px `--accent` ring with 2px offset), active, and disabled states.
- Check-off: a single control that toggles done, with a ~200ms ease-out fill using `--done`. Completed goals dim slightly and keep their text readable.
- Status chips: `open`, `done`, `moved`, `dropped`, each with a text label and an icon. Never convey status by color alone.
- Heatmap: 7 rows (Mon–Sun) by 26 weeks. Cells 12–14px, radius 4px. Five levels (no goals, 0%, 1–49%, 50–99%, 100% done), shown as an `--accent` opacity ramp. Today gets a 1px outline. Each cell has an `aria-label` like "Tue 12 Nov: 3 of 5 done" and a tooltip.
- Empty states: one calm sentence and one action. No illustrations.
- Command palette (Ctrl/Cmd+K): centered glass dialog, fuzzy filter, arrow-key navigation, Esc to close. Focus is trapped and restored.

## Motion
- Motion confirms an input landed or explains a change. 160–240ms, ease-out or a light spring. Use the View Transitions API for route changes when supported.
- No looping, parallax, or decorative animation. Respect `prefers-reduced-motion` by removing transforms and keeping only instant state changes.

## Copy
- Sentence case. Direct, calm, second person. No exclamation marks, no emoji, no streak-guilt wording.
- Example: "Nothing set yet. Add up to five goals for today."

## Accessibility
- Full keyboard operation. Logical tab order. Visible focus. Labelled form controls.
- Touch targets at least 40×40px on mobile.
- Text contrast at least 4.5:1, UI component contrast at least 3:1.
- Dialogs trap focus and restore it on close. Announce save and completion changes politely (`aria-live="polite"`).

## Banned patterns
- Inter, Roboto, Arial, or default system font as the design font.
- Purple-to-pink gradients, gradient text, neon glows, heavy drop shadows.
- A grid of identical equal-sized cards as the main layout.
- Emoji as icons, stock illustrations, decorative blobs.
- Fake charts or placeholder data in production builds.
- Glass behind long body text, nested glass inside glass.
- More than one accent color on a screen (the semantic status colors are the only exception).
- Centered marketing-style hero layouts. This is an app, not a landing page.

## Self-review before finishing UI work
1. Load the dev server and view Today, History, Goals, Weekly, and Review at 390px, 768px, and 1280px, in dark and light. If no browser tool is available, review the code against this file and say so in the final message.
2. Complete the main flow using only the keyboard.
3. Check contrast of text and status colors in both themes.
4. Toggle reduced motion and reduced transparency and confirm the app still reads cleanly.
5. Search the code for every banned pattern above and remove any hits.
