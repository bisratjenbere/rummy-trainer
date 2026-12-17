# 13-Card Rummy Strategy Trainer

A Next.js 16 App Router project with TypeScript, Tailwind CSS, Vitest, and next-intl for English and Amharic.

## Project Structure

```
src/
  engine/     Pure TypeScript game logic (no React/Next.js)
  ai/         AI opponent logic
  coach/      X-Ray Coach pattern detection
  drills/     Scenario drill data and runner
  components/ React components
  app/        Next.js App Router pages
messages/     i18n strings (en.json, am.json)
```

## Development

```bash
pnpm install          # Install dependencies
pnpm dev              # Start dev server
pnpm typecheck        # TypeScript check
pnpm lint             # ESLint
pnpm test             # Vitest unit tests
pnpm test:watch       # Vitest watch mode
pnpm e2e              # Playwright E2E tests
```

## Architecture Rules

1. `src/engine` is pure TypeScript - no React, Next.js, Math.random, or Date.now
2. `src/ai` and `src/coach` only import from `src/engine`
3. ESLint enforces these boundaries
4. All game logic is deterministic and seeded for reproducibility
5. Never mark a task done unless `pnpm typecheck`, `pnpm lint`, and `pnpm test` all pass

## Milestones

- **M1**: Headless rule engine (13-card, 3+3+3+4)
- **M2**: Board UI + auto-group organizer
- **M3**: X-Ray Coach overlay
- **M4**: Scenario drills + accuracy stats

See `.kiro/steering/` for detailed rules and product vision.
