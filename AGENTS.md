# Daily Five: agent instructions

## What this is
A local-first daily goals web app. Vite + React + TypeScript (strict) + Tailwind CSS. Data lives in IndexedDB via Dexie. There is no backend, no accounts, no network calls, and no analytics.

For any UI work, read and follow `DESIGN.md` first.

## Commands (npm)
- Dev server: `npm run dev`
- Typecheck: `npm run typecheck` (runs `tsc --noEmit`)
- Lint: `npm run lint`
- Test: `npm test` (Vitest, single run). Watch mode: `npm run test:watch`
- Build: `npm run build`

A task is not finished until typecheck, lint, test, and build all pass.

## Structure
- `src/domain/`: pure TypeScript only. Types, date keys, rollover logic, weekly stats, heatmap levels. No React, no Dexie, no `Date.now()` (take the clock as a parameter so tests can control it).
- `src/db/`: Dexie schema (versioned) and repository functions. The only place that touches IndexedDB.
- `src/features/{today,review,history,goals,weekly}/`: screens and their components.
- `src/ui/`: shared primitives (Tile, Button, Chip, Dialog, CommandPalette, Heatmap).
- `src/styles/tokens.css`: CSS variables from `DESIGN.md`. Tailwind reads from these.

## Conventions
- TypeScript strict. No `any`.
- Function components and hooks only. Read data with `useLiveQuery` from `dexie-react-hooks`. No global state library.
- A day is a local calendar string `YYYY-MM-DD` (a "date key"). Never derive day logic from raw timezone-dependent timestamps. Weeks start on Monday.
- At most 5 goals per date key. Enforce this in the domain/db layer, not only in the UI.
- Allowed runtime dependencies: `react`, `react-dom`, `dexie`, `dexie-react-hooks`, `lucide-react`, one self-hosted font package. Styling: `tailwindcss` with `@tailwindcss/vite`. Dev: `vite`, `typescript`, `eslint`, `vitest`, `@testing-library/react`, `jsdom`, `fake-indexeddb`. If you add anything else, justify it in the final message.
- Keyboard and accessibility basics are required: visible focus, labelled controls, logical tab order, `prefers-reduced-motion` respected.
- Unit-test `src/domain/`. Test `src/db/` with `fake-indexeddb`.

## Do not
- Do not add a backend, auth, analytics, CDN or remote font links, or use `localStorage` for app data.
- Do not weaken `tsconfig` or lint rules, delete tests, or special-case code to make a test pass. If a test exposes a real bug, fix the underlying logic.
- Do not leave dead code, unused dependencies, or placeholder copy (no lorem ipsum, no fake data in production builds).

## When unsure
Make a reasonable choice, keep moving, and list it under "Assumptions" in the final message.
