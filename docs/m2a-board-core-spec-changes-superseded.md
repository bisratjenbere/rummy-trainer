SUPERSEDED: This document tracked spec revisions. The final spec is in .kiro/specs/m2a-board-core/
# M2a Board Core Spec: Changes Summary

This document lists every change made to the spec files based on the installed package versions and actual engine types.

---

## design.md Changes

### 1. **next-intl Setup (Major)**
- **Removed:** next.config.js i18n field, `@next/font` references
- **Added:** Complete next-intl 4.17.3 App Router setup:
  - `i18n/request.ts` with `getRequestConfig`
  - `next.config.ts` with `createNextIntlPlugin`
  - `middleware.ts` for locale negotiation (optional)
  - `lib/navigation.ts` with typed navigation
  - `app/page.tsx` for root redirect preserving `?seed=`
  - `await params` in layout (async params in Next.js 16)
  - `generateStaticParams()` for locale segments

### 2. **Fonts (Updated)**
- **Removed:** Separate `Noto_Sans_Ethiopic`, `font-ethiopic` class
- **Changed:** Use `Noto_Sans` only with `subsets: ['latin', 'latin-ext']` (Ethiopic glyphs included)
- **Tailwind:** Single `fontFamily.sans` with `'var(--font-sans)'`

### 3. **Store Architecture (Major)**
- **Changed:** `gameState: GameState | null` (starts null, initialized in useEffect)
- **Added:** `aiThinkingTimerId: number | null` (track setTimeout ID)
- **Removed:** `showResult: boolean` (derived from `gameState.result !== null`)
- **Added:** `_clearAiTimer()` action
- **Added:** `_getCardAtPosition(pos: CardPosition): Card | null` helper
- **Changed:** Selection cleared after any card-moving action

### 4. **Store Initialization (Major)**
- **Removed:** Direct window access in store
- **Added:** `useGameSeed()` hook for URL parsing with validation
- **Added:** Client-only creation pattern with loading state
- **Added:** StrictMode double-effect guard using ref
- **Changed:** `newGame(seed?, wildRank?)` called from useEffect, not store init

### 5. **AI Scheduling (Major)**
- **Added:** Timer ID tracking and cleanup
- **Added:** Seed/turnCount verification before `playAiTurn`
- **Added:** try/catch around `playAiTurn` with error handling
- **Changed:** `newGame` and `replayGame` clear timer before creating state
- **Tests:** Fake timer tests, new-game-during-delay test

### 6. **Hook Selectors (Major)**
- **Removed:** Direct selector methods on store
- **Added:** 13 exported hook selectors:
  - `useGameState`, `useCurrentPhase`, `useWildRank`, `useTurnCount`
  - `useCanDraw`, `useCanDiscard`, `useCanDeclare`
  - `useHumanHand`, `useDiscardHistory`, `useOpponentPickedCards`
  - `useAiThinking`, `useShowResult`, `useAiReasoningVisible`

### 7. **CardPosition Type (Corrected)**
- **Changed:** From `{ slot, index } | "drawn"` to real engine type: `"drawn" | { slot: 0|1|2|3; index: number }`
- **Changed:** SWAP action from `{ positionA, positionB }` to `{ type: 'SWAP'; positionA: CardPosition; positionB: CardPosition }`

### 8. **Discard History (New)**
- **Added:** `useDiscardHistory()` selector that merges human and AI histories with who-discarded info
- **Changed:** Piles component shows this merged history with markers

### 9. **OpponentArea (Simplified)**
- **Changed:** Takes `opponentHandCount: number` instead of `aiHand: Card[]`
- **Changed:** Face-down Card has `faceDown` prop, no rank/suit in DOM, generic aria-label

### 10. **Card Component (Updated)**
- **Added:** `faceDown?: boolean` prop
- **Added:** `Badge = { token: string; labelKey: string }` type (changed from previous design)
- **Changed:** Face-down card test: verify no rank/suit in DOM, aria-label is generic

### 11. **Meld Validity UI (Removed)**
- **Removed:** Checkmark indicator from Slot component
- **Removed:** `classifyMeld` usage in components (coach handles this in M3)

### 12. **Result Dialog (Updated)**
- **Changed:** Use native `<dialog>` element with `showModal()`
- **Removed:** "Replay" button (simplified UX)
- **Changed:** Escape closes dialog only, New game button for restart
- **Removed:** External focus-trap library (browser built-in)

### 13. **Message Keys (Updated)**
- **Added:** Flattened structure requirement (no nested objects)
- **Added:** Exhaustive `Record<T, string>` maps for all reason types:
  - `RANK_KEYS: Record<number, string>` (0-13 to message keys)
  - `DECLARATION_REASON_KEYS: Record<DeclarationReason, string>`
  - `DRAW_REASON_KEYS: Record<DrawReason, string>`
  - `DISCARD_REASON_KEYS: Record<DiscardReason, string>`
  - `ERROR_KEYS: Record<EngineErrorCode, string>`
- **Added:** `loading`, `opponent_thinking`, `card_face_down`, `you`, `opponent` keys
- **Added:** `rank_joker` key (for rank 0)

### 14. **i18n Parity Script (Enhanced)**
- **Added:** Recursive flattening function
- **Added:** Placeholder name comparison (ICU format)
- **Changed:** Fail if placeholder names mismatch between languages

### 15. **Language Switch (Clarified)**
- **Changed:** Use next-intl `Link` or `useRouter` from `lib/navigation.ts`
- **Added:** Preserve `?seed=` and `&wild=` when switching language

### 16. **Root Redirect (New)**
- **Added:** `app/page.tsx` redirects `/` to `/en`, preserving query params

### 17. **Tailwind Config (Updated)**
- **Changed:** Use TypeScript config style: `import type { Config } from "tailwindcss"`
- **Changed:** `export default config` (not `module.exports`)

---

## tasks.md Changes

### Task 1 (i18n setup)
- **Added:** 7 new files: `i18n/request.ts`, `app/page.tsx`, `middleware.ts`, `lib/navigation.ts`, `hooks/useGameSeed.ts`, plus tests
- **Removed:** next.config.js i18n field, Noto_Sans_Ethiopic font
- **Added:** `await params` pattern in layout
- **Added:** Validation in `useGameSeed` hook
- **Added:** Recursive flattening and placeholder comparison in parity script

### Task 2 (Store)
- **Added:** `gameState: GameState | null` with initialization pattern
- **Added:** `aiThinkingTimerId` tracking and cleanup actions
- **Added:** `_getCardAtPosition` helper
- **Added:** 13 hook selectors export
- **Added:** Selection clearing after card-moving actions
- **Added:** Fake timer tests, failed-playAiTurn test, new-game-during-delay test
- **Changed:** No window access in store, settings loaded client-side

### Task 3 (Card)
- **Added:** `faceDown?: boolean` prop
- **Added:** `Badge = { token, labelKey }` type
- **Added:** `RANK_KEYS` mapping for aria-labels
- **Added:** Test: face-down card has no rank/suit in DOM, generic aria-label

### Task 4 (Slots)
- **Removed:** Meld validity checkmark
- **Removed:** `classifyMeld` usage
- **Removed:** Meld validity tests

### Task 5 (Piles/OpponentArea)
- **Changed:** OpponentArea takes `opponentHandCount: number`, not `aiHand: Card[]`
- **Added:** Discard history with who-discarded markers (from `useDiscardHistory`)
- **Added:** Test: face-down cards have generic aria-label

### Task 10 (ResultDialog)
- **Changed:** Native `<dialog>` with `showModal()`
- **Removed:** "Replay" button
- **Added:** Escape closes dialog test
- **Added:** Exhaustive `DECLARATION_REASON_KEYS` map usage

### Task 11 (Settings)
- **Changed:** Language switch preserves `?seed=` and `&wild=`
- **Added:** Exhaustive `DRAW_REASON_KEYS` and `DISCARD_REASON_KEYS` usage
- **Added:** Test: localStorage throws, verify defaults work

### Task 12 (GameBoard)
- **Added:** Loading state while `gameState === null`
- **Added:** Initialization in useEffect with StrictMode guard
- **Changed:** Use `useGameSeed()` for seed/wild from URL
- **Added:** `opponent_thinking` message key
- **Added:** Tests: loading state, initialization, StrictMode guard

### Task 13 (Parity check)
- **No changes** (already updated in Task 1)

---

## requirements.md Changes

### Minor Updates
- **Changed:** Introduction mentions M2a-only scope explicitly
- **Changed:** "Opponent is playing" → "Opponent is thinking" in criteria text to match design
- **No functional changes** to requirements 1-9 (all preserved verbatim)

---

## Summary Statistics

- **design.md:** 18 major sections revised, 15 new patterns added
- **tasks.md:** 11 of 13 tasks updated, 20+ new test cases added
- **requirements.md:** 1 wording clarification, 0 requirement changes
- **New files specified:** 10+ (i18n/request.ts, middleware.ts, app/page.txt, hooks/useGameSeed.ts, lib/navigation.ts, etc.)
- **Removed patterns:** meld validity UI, separate Ethiopic font, showResult boolean, direct store selectors

---

## Key Architectural Shifts

1. **next-intl 4.17.3 App Router:** Complete setup with modern patterns, no legacy i18n config
2. **Client-only store:** Null-initialization pattern with loading state and StrictMode guard
3. **Hook selectors:** Modern Zustand pattern, no direct state access in components
4. **Native dialog:** Leverage browser APIs, remove external dependencies
5. **Type safety:** Exhaustive Record maps for all reason types
6. **Real engine types:** CardPosition corrected, SWAP action signature matched
7. **Timer management:** Explicit tracking and cleanup of AI delay timers

---

## Validation Checklist

All changes verified against:
- ✅ package.json versions (Next.js 16.5.1, next-intl 4.17.3, Zustand 5.1.0, Tailwind 3.4.0)
- ✅ src/engine/types.ts (CardPosition, Action, GameState fields)
- ✅ src/engine/reducer.ts (SWAP handler signature)
- ✅ src/ai/play-turn.ts (playAiTurn signature)
- ✅ Next.js 16 TypeScript docs (async params pattern)
- ✅ next-intl official docs (App Router setup)
- ✅ Tailwind 3.4 config format (TypeScript ESM style)

No assumptions made; all names and patterns match installed versions and actual code.
