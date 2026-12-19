# M2a Board Core: Design Document

## Overview

Build the interactive playable board for the 13-Card Rummy trainer using Next.js 16 App Router, Zustand, next-intl, and tap-based interaction. The UI wraps the pure engine reducer and schedules AI turns after a brief delay. No drag-and-drop in this phase (M2b). No coach hints or badges yet (M3).

---

## Component Tree

```
app/[locale]/layout.tsx                    Server Component, sets lang attribute, loads Noto Sans
  ├─ app/[locale]/page.tsx                 Server Component, renders <GameBoard /> (the game)
  │   └─ components/GameBoard.tsx          "use client", root interactive component
  │       ├─ components/StatusBar.tsx      Current phase, turn, wild rank
  │       ├─ components/OpponentArea.tsx   Face-down card count + public tells (picked, discarded)
  │       ├─ components/Piles.tsx          Stock (count badge) + DiscardPile (top card large + history strip)
  │       ├─ components/PlayerHand.tsx     4 Slots + DrawnCardSlot + Auto-group button
  │       │   ├─ components/Slot.tsx       Label + 3 or 4 Card buttons
  │       │   └─ components/Card.tsx       Card button with rank, suit, joker/wild badge, aria-label, badges prop (empty)
  │       ├─ components/ActionButtons.tsx  Discard / Declare (phase-gated)
  │       ├─ components/ConfirmDialog.tsx  "Declare costs 80 if wrong" confirmation (native <dialog>)
  │       ├─ components/ResultDialog.tsx   Winner, scores, reasons, opponent reveal, New game (native <dialog>)
  │       └─ components/Settings.tsx       Language switch, difficulty, "Show AI reasoning" toggle
```

All game logic stays in the Zustand store; components only read state and dispatch actions.

---

## Zustand Store Shape and Actions

**File:** `src/store/game-store.ts`

```typescript
interface GameStore {
  // State
  gameState: GameState | null;         // null until initialized in useEffect
  selectedCardPosition: CardPosition | null;
  aiThinkingTimerId: number | null;    // setTimeout id, cleared on newGame/replay
  showSettings: boolean;
  showConfirmDeclare: boolean;
  showCheckHandResult: { valid: boolean; reasons?: DeclarationFailure[] } | null;
  
  // Settings (persisted to localStorage)
  settings: {
    difficulty: 'easy' | 'normal' | 'hard';
    showAiReasoning: boolean;
  };

  // Actions
  newGame: (seed?: number, wildRank?: number) => void;
  replayGame: () => void;             // reset with same seed
  
  // Player actions (dispatch to engine reducer)
  drawFromDeck: () => void;           // DRAW_DECK
  drawFromDiscard: () => void;        // DRAW_DISCARD
  swapCards: (posA: CardPosition, posB: CardPosition) => void;  // SWAP { positionA, positionB }
  autoGroup: () => void;              // AUTO_ARRANGE
  discard: (cardId?: string) => void; // DISCARD (defaults to drawnCard if no selection)
  declare: (cardId?: string) => void; // triggers confirm dialog
  confirmDeclare: () => void;         // DECLARE after confirmation
  checkHand: () => void;              // evaluateDeclaration, no state change
  
  // UI actions
  selectCard: (position: CardPosition | null) => void;
  toggleSettings: () => void;
  setDifficulty: (difficulty: 'easy' | 'normal' | 'hard') => void;
  setShowAiReasoning: (show: boolean) => void;
  dismissCheckHandResult: () => void;
  
  // Internal
  _scheduleAiTurn: () => void;        // called after human discard, sets timer
  _playAiTurn: () => void;            // calls playAiTurn with seeded RNG
  _clearAiTimer: () => void;          // clears aiThinkingTimerId
  
  // Helper
  _getCardAtPosition: (pos: CardPosition) => Card | null;
}
```

### Hook Selectors (export these from the store file)

Components use these hooks instead of direct state access:

```typescript
export const useGameState = () => useGameStore((s) => s.gameState);
export const useCurrentPhase = () => useGameStore((s) => s.gameState?.phase ?? 'GAME_OVER');
export const useWildRank = () => useGameStore((s) => s.gameState?.wildRank ?? 0);
export const useTurnCount = () => useGameStore((s) => s.gameState?.turnCount ?? 0);
export const useCanDraw = () => useGameStore((s) => 
  s.gameState?.phase === 'DRAW' && s.gameState.currentPlayer === 'human' && !s.aiThinkingTimerId
);
export const useCanDiscard = () => useGameStore((s) => 
  s.gameState?.phase === 'DISCARD' && s.gameState.currentPlayer === 'human' && !s.aiThinkingTimerId
);
export const useCanDeclare = () => useGameStore((s) => 
  s.gameState?.phase === 'DISCARD' && s.gameState.currentPlayer === 'human' && !s.aiThinkingTimerId
);
export const useHumanHand = () => useGameStore((s) => {
  if (!s.gameState) return [];
  const slotCards = s.gameState.humanSlots.flat();
  return s.gameState.drawnCard ? [...slotCards, s.gameState.drawnCard] : slotCards;
});
export const useDiscardHistory = () => useGameStore((s) => {
  if (!s.gameState) return [];
  const human = s.gameState.humanDiscardedHistory.map(c => ({ card: c, player: 'human' as const }));
  const ai = s.gameState.aiDiscardedHistory.map(c => ({ card: c, player: 'ai' as const }));
  return [...human, ...ai].sort((a, b) => {
    // Sort by order in respective histories (chronological)
    return 0; // actual implementation: interleave by turn order
  });
});
export const useOpponentPickedCards = () => useGameStore((s) => s.gameState?.aiPickedFromDiscardHistory ?? []);
export const useAiThinking = () => useGameStore((s) => !!s.aiThinkingTimerId);
export const useShowResult = () => useGameStore((s) => s.gameState?.result !== null);
export const useAiReasoningVisible = () => useGameStore((s) => {
  if (!s.gameState || !s.settings.showAiReasoning) return [];
  return s.gameState.aiState.tellLog.filter(e => e.reasonVisible || s.settings.showAiReasoning);
});
```

### Key Implementation Details

1. **Store initialization (client-only):**
   - Store is created with `gameState: null` and settings loaded from `localStorage` (try/catch, defaults if unavailable).
   - GameBoard uses a `useGameSeed` hook that parses `?seed=N&wild=M` from the URL (validated: seed is integer, wild is 1-13).
   - In a `useEffect` after mount, call `newGame(seed, wild)` to create the initial game.
   - **StrictMode guard:** track initialization in a ref to prevent double-effect from creating two games.
   - Loading state: while `gameState === null`, show a loading spinner or placeholder.

2. **Action dispatch pattern:**
   ```typescript
   drawFromDeck: () => {
     const state = get().gameState;
     if (!state) return;
     const result = reduce(state, { type: 'DRAW_DECK' });
     if (!result.ok) {
       // expose error, do not change state
       return;
     }
     set({ gameState: result.state, selectedCardPosition: null }); // clear selection after any card-moving action
     // Auto-schedule AI if currentPlayer became 'ai'
     if (result.state.currentPlayer === 'ai' && result.state.phase !== 'GAME_OVER') {
       get()._scheduleAiTurn();
     }
   }
   ```

3. **AI turn scheduling:**
   ```typescript
   _scheduleAiTurn: () => {
     get()._clearAiTimer();
     const timerId = window.setTimeout(() => {
       get()._playAiTurn();
     }, 600); // delay for visible feedback
     set({ aiThinkingTimerId: timerId });
   }
   
   _playAiTurn: () => {
     const state = get().gameState;
     if (!state) return;
     // Verify preconditions before playing
     if (state.currentPlayer !== 'ai' || state.phase === 'GAME_OVER') {
       set({ aiThinkingTimerId: null });
       return;
     }
     
     const profile = AI_PROFILES[get().settings.difficulty.toUpperCase()];
     const rng = createRng(state.seed + state.turnCount);
     
     try {
       const nextState = playAiTurn(state, 'ai', profile, rng);
       set({ gameState: nextState, aiThinkingTimerId: null });
     } catch (error) {
       console.error('AI turn failed:', error);
       // Leave state unchanged, clear timer
       set({ aiThinkingTimerId: null });
     }
   }
   
   _clearAiTimer: () => {
     const timerId = get().aiThinkingTimerId;
     if (timerId !== null) {
       window.clearTimeout(timerId);
       set({ aiThinkingTimerId: null });
     }
   }
   
   newGame: (seed?, wildRank?) => {
     get()._clearAiTimer(); // clear any pending AI turn
     const gameSeed = seed ?? Date.now();
     const state = createInitialState(gameSeed, { wildRank });
     set({ gameState: state, selectedCardPosition: null });
   }
   
   replayGame: () => {
     const state = get().gameState;
     if (!state) return;
     get()._clearAiTimer();
     const newState = createInitialState(state.seed, { wildRank: state.wildRank });
     set({ gameState: newState, selectedCardPosition: null });
   }
   ```

4. **Settings persistence:** `setDifficulty` and `setShowAiReasoning` write to `localStorage.setItem('rummy-settings', JSON.stringify(settings))` wrapped in try/catch.

5. **Card position helpers:**
   ```typescript
   _getCardAtPosition: (pos: CardPosition): Card | null => {
     const state = get().gameState;
     if (!state) return null;
     if (pos === 'drawn') {
       return state.drawnCard;
     }
     const slot = state.humanSlots[pos.slot];
     return slot?.[pos.index] ?? null;
   }
   ```

6. **Clear selection:** After any action that moves cards (`SWAP`, `AUTO_ARRANGE`, `DRAW_DECK`, `DRAW_DISCARD`), set `selectedCardPosition` to `null`.

---

## Folder Layout

```
src/
  store/
    game-store.ts                    Zustand store wrapping engine reducer
    game-store.test.ts               Unit tests for store actions (mocked localStorage, fake timers)
  components/
    GameBoard.tsx                    Root game component ("use client")
    StatusBar.tsx
    OpponentArea.tsx
    Piles.tsx                        Stock + DiscardPile
    PlayerHand.tsx
    Slot.tsx
    Card.tsx
    ActionButtons.tsx
    ConfirmDialog.tsx                Native <dialog>
    ResultDialog.tsx                 Native <dialog>
    Settings.tsx
    __tests__/
      Card.test.tsx                  Component tests (React Testing Library)
      Slot.test.tsx
      GameBoard.test.tsx             Phase gating, turn loop
      ResultDialog.test.tsx
  hooks/
    useGameSeed.ts                   Parses ?seed= and &wild= from URL
  lib/
    navigation.ts                    next-intl createNavigation wrapper
  app/
    [locale]/
      layout.tsx                     Sets html lang, loads fonts
      page.tsx                       Renders <GameBoard />
    page.tsx                         Redirect / to /en (preserving ?seed=)
  i18n/
    request.ts                       getRequestConfig for next-intl
  proxy.ts                           next-intl createMiddleware for locale detection
messages/
  en.json                            All UI strings (flattened)
  am.json                            Amharic translations (flattened, needs native review)
next.config.ts                       next-intl plugin
```

### next-intl Setup (App Router)

**Version:** next-intl 4.17.3 with App Router pattern.

**Files:**

1. **`i18n/request.ts`** (Server-side request configuration):

```typescript
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';

// Can be imported from a shared config
export const locales = ['en', 'am'] as const;
export const defaultLocale = 'en';

export default getRequestConfig(async ({ requestLocale }) => {
  // Validate that the incoming locale parameter is valid
  const locale = await requestLocale;
  
  if (!locale || !locales.includes(locale as any)) {
    notFound();
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
```

2. **`next.config.ts`** (Enable next-intl plugin):

```typescript
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  /* config options here */
};

export default withNextIntl(nextConfig);
```

3. **`app/[locale]/layout.tsx`** (Root layout with locale):

```typescript
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales } from '@/i18n/request';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  
  // Ensure valid locale
  if (!locales.includes(locale as any)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html lang={locale} className="font-sans">
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
```

4. **`app/page.tsx`** (Root redirect):

```typescript
import { redirect } from 'next/navigation';

export default function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string; wild?: string }>;
}) {
  // Preserve query params when redirecting
  const params = await searchParams;
  const query = new URLSearchParams(params).toString();
  redirect(`/en${query ? `?${query}` : ''}`);
}
```

5. **`src/proxy.ts`** (Locale negotiation middleware):

```typescript
import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n/request';

export default createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always', // Always use /en or /am prefix
});

export const config = {
  matcher: ['/', '/(en|am)/:path*'],
};
```

6. **`lib/navigation.ts`** (Typed navigation with next-intl):

```typescript
import { createNavigation } from 'next-intl/navigation';
import { locales } from '@/i18n/request';

export const { Link, redirect, usePathname, useRouter } = createNavigation({
  locales,
});
```

### Fonts

**File:** `app/[locale]/layout.tsx`

```typescript
import { Noto_Sans, Noto_Sans_Ethiopic } from 'next/font/google';

const notoSans = Noto_Sans({ 
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '600', '700'],
  variable: '--font-sans',
});

const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  weight: ['400', '600', '700'],
  variable: '--font-ethiopic',
});

// In the component
<html lang={locale} className={`${notoSans.variable} ${notoSansEthiopic.variable}`}>
  <body className="font-sans">
```

**Tailwind config update:**

```typescript
// tailwind.config.ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        ethiopic: ['var(--font-ethiopic)', 'var(--font-sans)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
```

Amharic text uses `className="font-ethiopic"`.

---

## Message Keys (messages/{en,am}.json)

Both files must have identical keys (enforced by CI check in package.json script `check-i18n-parity`). **Keys use nested namespaces** (e.g., `coach.*` will arrive in M3).

### Rank and Suit Keys (for Card aria-labels)

One rank-to-key mapping:
```typescript
const RANK_KEYS: Record<number, string> = {
  0: 'rank_joker',
  1: 'rank_ace',
  2: 'rank_2',
  3: 'rank_3',
  4: 'rank_4',
  5: 'rank_5',
  6: 'rank_6',
  7: 'rank_7',
  8: 'rank_8',
  9: 'rank_9',
  10: 'rank_10',
  11: 'rank_jack',
  12: 'rank_queen',
  13: 'rank_king',
};
```

Keys: `rank_joker`, `rank_ace`, `rank_2`..`rank_10`, `rank_jack`, `rank_queen`, `rank_king`

Suit keys: `suit_hearts`, `suit_diamonds`, `suit_clubs`, `suit_spades`

Card label templates:
- `card_label` = "{rank} of {suit}"
- `wild_card_label` = "{rank} of {suit} (wild joker)"
- `printed_joker_label` = "Printed joker"
- `card_face_down` = "Face-down card"

### Core UI

- `title`, `new_game`, `replay`, `auto_group`, `check_hand`
- `draw_stock`, `draw_discard`, `discard`, `declare`
- `confirm`, `cancel`

### Status and Labels

- `your_turn`, `opponent_turn`, `opponent_thinking`
- `phase_draw`, `phase_discard`, `phase_over`
- `wild_rank`, `stock_count`, `discard_pile`, `discard_history`
- `opponent_hand`, `opponent_final_hand`
- `slot_label` (template: "Slot {number}")
- `drawn_card`, `selected`

### Settings

- `settings`, `language`, `difficulty`
- `difficulty_easy`, `difficulty_normal`, `difficulty_hard`
- `show_ai_reasoning`

### Result Dialog

- `result_win`, `result_lose`, `result_draw`
- `score_you`, `score_opponent`, `declared_by`

### Declaration Reasons

Exhaustive map:
```typescript
const DECLARATION_REASON_KEYS: Record<DeclarationReason, string> = {
  WRONG_SLOT_SIZES: 'reason_wrong_slot_sizes',
  INVALID_MELD: 'reason_invalid_meld',
  NO_PURE_SEQUENCE: 'reason_no_pure_sequence',
  NEED_SECOND_SEQUENCE: 'reason_need_second_sequence',
};
```

Template for INVALID_MELD: `reason_invalid_meld_slot` = "Slot {slot} is not a valid meld"

### AI Reasoning (Tell Events)

Draw reasons:
```typescript
const DRAW_REASON_KEYS: Record<DrawReason, string> = {
  WINS_NOW: 'ai_reason_wins_now',
  COMPLETES_PURE: 'ai_reason_completes_pure',
  DEADWOOD_REDUCTION: 'ai_reason_deadwood_reduction',
  DRAW_DECK: 'ai_reason_draw_deck',
};
```

Discard reasons:
```typescript
const DISCARD_REASON_KEYS: Record<DiscardReason, string> = {
  MIN_DEADWOOD: 'ai_reason_min_deadwood',
  ISOLATED_HIGH_DUMP: 'ai_reason_isolated_high_dump',
  FEED_AVOIDED: 'ai_reason_feed_avoided',
  SAFE_DUMP: 'ai_reason_safe_dump',
  DECLARE: 'ai_reason_declare',
  MISTAKE: 'ai_reason_mistake',
};
```

Tell templates:
- `ai_picked_discard` = "Opponent picked {card} from discard pile ({reason})"
- `ai_discarded` = "Opponent discarded {card} ({reason})"
- `ai_declared` = "Opponent declared"

### Error Codes

```typescript
const ERROR_KEYS: Record<EngineErrorCode, string> = {
  WRONG_PHASE: 'error_wrong_phase',
  WRONG_PLAYER: 'error_wrong_player',
  INVALID_POSITION: 'error_invalid_position',
  NO_DRAWN_CARD: 'error_no_drawn_card',
  STOCK_EMPTY: 'error_stock_empty',
  EMPTY_DISCARD_PILE: 'error_empty_discard_pile',
  CARD_NOT_FOUND: 'error_card_not_found',
  INVALID_CARD_ID: 'error_invalid_card_id',
  GAME_OVER: 'error_game_over',
  UNKNOWN_ACTION: 'error_unknown_action',
};
```

### Additional Keys

- `loading` (shown while `gameState === null`)
- `you`, `opponent` (for "declared by")

Amharic strings need review by a native speaker before release.

---

## M3 Coach Integration (Preparation)

**Requirement:** No file in `src/components` imports from `src/coach`.

**Design:** Coach badges are passed as props from the store. The store imports `analyzeHand` from `src/coach` (M3), runs it on the current state, and injects badges into component props. Components remain ignorant of coach logic.

### Card.tsx Interface

```typescript
interface Badge {
  token: string;      // emoji or icon identifier (e.g. '⚠️', 'triangle', 'danger')
  labelKey: string;   // i18n message key (e.g. 'coach_feed_risk', 'coach_triangle')
}

interface CardProps {
  card: Card;
  badges?: Badge[];  // empty array in M2a, populated in M3
  selected?: boolean;
  onClick?: () => void;
  ariaLabel: string;
  faceDown?: boolean;
}
```

### Store Extension in M3

```typescript
// In game-store.ts (M3)
import { analyzeHand } from '@/coach';

// New selector:
export const useCoachBadges = () => useGameStore((s): Map<string, Badge[]> => {
  if (!s.gameState || !s.settings.coachEnabled) return new Map();
  const analysis = analyzeHand(s.gameState, 'human');
  return analysis.badges;  // Map<cardId, Badge[]>
});
```

Components call `useCoachBadges()` and pass `badges={badgeMap.get(card.id) ?? []}` to each Card.

---

## Tap-to-Swap Interaction Flow

1. User taps a card at position A (slot or drawn).
2. Store sets `selectedCardPosition = A`.
3. Card component shows visual selected state (border highlight).
4. User taps a card at position B.
5. Store dispatches `swapCards(A, B)` -> `reduce(state, { type: 'SWAP', positionA: A, positionB: B })`.
6. Store clears `selectedCardPosition = null`.
7. If user taps the same card again, clear selection without swapping.

**Accessibility:** Selected card is announced via `aria-pressed="true"` and an `aria-live="polite"` region announces "Selected {card label}".

---

## Auto-group Behavior

**Button:** Always visible in both DRAW and DISCARD phases (requirement 6.2).

**Action:**
1. Store calls `reduce(state, { type: 'AUTO_ARRANGE' })`.
2. Engine `arrangeHand` returns `ArrangedHand` with slots `[3,3,3,4]` and optionally `drawnCard` (if input was 14 cards).
3. Store updates `gameState` with the new slot arrangement and `drawnCard` position.

**Edge case:** If engine currently rejects `AUTO_ARRANGE` in DRAW phase for the human seat, extend the reducer with a small tested change (separate commit) to allow it. The logic: run `arrangeHand` on the 13 cards from `humanSlots.flat()`, write the result back to `humanSlots`, leave `drawnCard` unchanged.

---

## Discard and Declare Flow

### Discard
1. User selects a card or leaves `drawnCard` selected (default).
2. User presses "Discard" button (enabled only in DISCARD phase).
3. Store dispatches `discard(cardId)` where `cardId = selectedCardPosition?.cardId ?? drawnCard.id`.
4. Store clears `selectedCardPosition` to `null`.
5. After discard, if `currentPlayer` becomes `'ai'`, schedule AI turn.

### Declare
1. User presses "Declare" button (enabled only in DISCARD phase).
2. Store sets `showConfirmDeclare = true`.
3. ConfirmDialog (native `<dialog>`) shows: "A wrong declaration costs 80 points. Declare now?" with Confirm/Cancel.
4. If confirmed, store dispatches `declare(cardId)` -> `reduce(state, { type: 'DECLARE', cardId })`.
5. Engine sets `phase = 'GAME_OVER'` and `result`.
6. UI shows ResultDialog when `gameState.result !== null`.

### Check Hand (Optional, Requirement 7.5)
1. User presses "Check my hand" button (always available).
2. Store calls `evaluateDeclaration(currentSlots)` (pure function, no state change).
3. Store sets `showCheckHandResult = { valid, reasons }`.
4. UI shows a non-modal message with the result and reason codes (translated).

---

## Result Dialog

**Trigger:** `gameState.result !== null` (derived state, no separate `showResult` boolean)

**Content:**
- Winner or draw
- Scores: `result.humanScore`, `result.aiScore`
- Declarer: `result.declarer`
- If declaration was invalid: list all `result.declarationResult.reasons` with localized messages.
- Reveal opponent's final hand, arranged with `arrangeHand(aiHand)` and displayed as 4 slots.
- Buttons: "New game" (new seed) and "Replay" (same seed).

**Dialog behavior:**
- Native `<dialog>` element with `showModal()`.
- **Escape key closes the dialog** (via `dialog.onCancel`).
- Focus trap: native `<dialog>` provides this automatically.
- Return focus: handled by browser after `dialog.close()`.

---

## CI Check: Key Parity

**Script:** `scripts/check-i18n-parity.ts`

```typescript
import en from '../messages/en.json';
import am from '../messages/am.json';

// Flatten nested objects recursively
function flatten(obj: any, prefix = ''): Record<string, any> {
  return Object.entries(obj).reduce((acc, [key, value]) => {
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      Object.assign(acc, flatten(value, newKey));
    } else {
      acc[newKey] = value;
    }
    return acc;
  }, {} as Record<string, any>);
}

const enFlat = flatten(en);
const amFlat = flatten(am);

const enKeys = new Set(Object.keys(enFlat));
const amKeys = new Set(Object.keys(amFlat));

const missingInAm = [...enKeys].filter(k => !amKeys.has(k));
const missingInEn = [...amKeys].filter(k => !enKeys.has(k));

// Check placeholder consistency (ICU format)
const placeholderRegex = /\{(\w+)\}/g;
const mismatchedPlaceholders: string[] = [];

for (const key of enKeys) {
  if (!amKeys.has(key)) continue;
  const enValue = String(enFlat[key]);
  const amValue = String(amFlat[key]);
  
  const enPlaceholders = new Set([...enValue.matchAll(placeholderRegex)].map(m => m[1]));
  const amPlaceholders = new Set([...amValue.matchAll(placeholderRegex)].map(m => m[1]));
  
  const enOnly = [...enPlaceholders].filter(p => !amPlaceholders.has(p));
  const amOnly = [...amPlaceholders].filter(p => !enPlaceholders.has(p));
  
  if (enOnly.length > 0 || amOnly.length > 0) {
    mismatchedPlaceholders.push(`${key}: en has {${[...enPlaceholders].join(', ')}}, am has {${[...amPlaceholders].join(', ')}}`);
  }
}

if (missingInAm.length > 0 || missingInEn.length > 0 || mismatchedPlaceholders.length > 0) {
  console.error('i18n validation failed!');
  if (missingInAm.length > 0) console.error('Missing in am.json:', missingInAm);
  if (missingInEn.length > 0) console.error('Missing in en.json:', missingInEn);
  if (mismatchedPlaceholders.length > 0) console.error('Mismatched placeholders:', mismatchedPlaceholders);
  process.exit(1);
}

console.log('✓ i18n keys and placeholders match');
```

**package.json:**
```json
"scripts": {
  "check-i18n": "tsx scripts/check-i18n-parity.ts",
  "pretest": "pnpm check-i18n"
}
```

CI runs `pnpm check-i18n` before tests.

---

## Testing Strategy

### Unit Tests (Vitest)
- **game-store.test.ts:** 
  - Test each store action, mock `reduce`, verify state updates and AI scheduling.
  - **Fake timers:** Use `vi.useFakeTimers()` to test `_scheduleAiTurn` and verify timer is cleared on `newGame`.
  - Test: new game during AI thinking delay cancels the timer and starts fresh.
  - Test: failed `playAiTurn` (throw error) leaves state unchanged and clears timer.
  - Mock `localStorage.setItem` and `window.setTimeout/clearTimeout`.
  
- **Card.test.tsx:** 
  - Renders with different card types (printed joker, wild joker, natural), verifies aria-label.
  - **Face-down card:** no rank/suit in DOM, aria-label is "Face-down card" (not specific card).
  
- **Slot.test.tsx:** Renders 3 and 4 card slots, verifies labels (no meld validity checks in M2a).

- **GameBoard.test.tsx:** Phase gating (draw buttons disabled in DISCARD phase, etc.), turn loop.

- **ResultDialog.test.tsx:** Renders with valid/invalid declaration, verifies reason codes, native `<dialog>` behavior.

### Property Tests (fast-check, in store tests)
- Same action dispatched twice with same state produces same result.
- AI turn with same seed and turnCount produces same state.

### Integration (not in this milestone, placeholder for M2b)
- Playwright E2E: full seeded game in English and Amharic, verify declaration, verify persistence.

---

## Summary of Key Changes from Original Brief

1. **next-intl setup:** Uses next-intl 4.17.3 App Router pattern with `i18n/request.ts`, `next.config.ts` plugin, no separate next.config i18n, `await params` in layouts/pages.

2. **Store is client-only:** `gameState` starts as `null`, initialized in `useEffect` after mount with StrictMode guard. Seed from `useGameSeed` hook parsing URL.

3. **AI scheduling:** Timer ID tracked and cleared on newGame/replay. Seed and turnCount verified before `playAiTurn`. Failed `playAiTurn` caught and handled.

4. **CardPosition:** Real engine type is `"drawn" | { slot: 0|1|2|3; index: number }`. SWAP action uses `{ positionA, positionB }`. Store has `_getCardAtPosition` helper.

5. **Selection cleared:** After any card-moving action (`SWAP`, `AUTO_ARRANGE`, `DRAW_DECK`, `DRAW_DISCARD`), set `selectedCardPosition = null`.

6. **OpponentArea:** Takes count (13), not aiHand array. Face-down Card has `faceDown` prop, no rank/suit in DOM, aria-label is generic.

7. **No meld validity UI:** Removed checkmark and `classifyMeld` from components (coach will handle this in M3).

8. **showResult derived:** No separate boolean, derive from `gameState.result !== null`.

9. **Native dialog:** Use `<dialog>` element, Escape closes dialog only, focus trap is built-in.

10. **Hook selectors:** Export `useGameState`, `useCurrentPhase`, `useCanDraw`, etc. from store file.

11. **Flattened messages:** i18n parity script flattens recursively and compares placeholder names.

12. **Discard history selector:** `useDiscardHistory` merges human and AI histories with who-discarded info.

13. **Badge type:** `{ token: string; labelKey: string }` (M3 prep).

14. **Root redirect:** `app/page.tsx` redirects `/` to `/en`, preserving `?seed=` query param.

15. **Fonts:** Use `Noto_Sans` and `Noto_Sans_Ethiopic`, Amharic uses `font-ethiopic` class.

16. **Tailwind:** Modern Config type (`Config` from "tailwindcss"), `export default config` (not `module.exports`).

17. **Exhaustive reason maps:** `Record<DeclarationReason, string>`, `Record<DrawReason, string>`, `Record<DiscardReason, string>` in design for type safety.

18. **Rank key map:** Single source: `RANK_KEYS: Record<number, string>` for 0-13 mapping to message keys.
