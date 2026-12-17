---
inclusion: always
---
# Tech Stack (do not change without asking)

- Framework: Next.js 16.x stable, App Router. Use `next@latest` and pin the newest
  patched 16.5.x release (a security release was scheduled for 2026-12-15). Never canary/rc.
- Language: TypeScript, `strict: true`, `noUncheckedIndexedAccess: true`. No `any`.
- Runtime: current Node.js LTS. Package manager: pnpm.
- Styling: Tailwind CSS.
- Drag and drop: @dnd-kit (must also support tap-to-swap on mobile).
- State: Zustand store wrapping the pure engine reducer (the reducer is the source of truth).
- i18n: next-intl, messages in /messages/en.json and /messages/am.json, routes /en and /am.
- Fonts: next/font with Noto Sans Ethiopic for Amharic.
- Tests: Vitest + fast-check (property tests). E2E: Playwright.
- Persistence: localStorage for stats and language (no backend in v1).
- Quality gates: `pnpm typecheck`, `pnpm lint`, `pnpm test` must pass before a task is done.

## Architecture rules
1. `src/engine` is pure TypeScript: no React, no Next, no DOM, no Math.random/Date.now.
2. `src/ai` and `src/coach` import only from `src/engine`.
3. Coach output is `{ key, params, cardIds, severity }`, never display strings.
4. `src/drills` is JSON data plus a small runner; adding a drill needs no code change.
5. Only `src/components` and `src/app` touch React.
6. Game logic runs client-side. Interactive components use "use client".
7. Seeded shuffle everywhere so games and bugs are reproducible.

## Folder layout
```
src/
  engine/     cards, validate, deadwood, partition, reducer, proximity, constants
  ai/         decideDraw, decideDiscard, profiles
  coach/      detectors/, analyze
  drills/     data/*.json, runner
  components/ Card, Slot, Board, CoachFeed, DrillPanel, LanguageSwitch
  app/[locale]/  page.tsx, drills/page.tsx, stats/page.tsx
messages/     en.json, am.json
```
