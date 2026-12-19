# M2a Board Core: Task Breakdown

All tasks are small, tested, and committed individually following the git workflow. Each task satisfies specific requirements from `requirements.md`.

**Quality gates (must pass before commit):** `pnpm typecheck && pnpm lint && pnpm test`

---

## Task 1: i18n setup + locale routes + fonts + hooks

**Satisfies:** Requirement 9 (parts 1, 3)

**Implementation:**
1. Install next-intl@4.17.3 and pin next@16.5.3 exactly (update package.json).
2. Create `i18n/request.ts` with `getRequestConfig` returning `{ locale, messages }` and locale validation.
3. Create `messages/en.json` and `messages/am.json` with all keys from design.md (nested namespaces, placeholder Amharic strings).
4. Update `next.config.ts` to use `createNextIntlPlugin('./i18n/request.ts')`.
5. Create `app/[locale]/layout.tsx`:
   - `await params` to get `{ locale }`.
   - Validate locale against allowed list.
   - Load `Noto_Sans` and `Noto_Sans_Ethiopic` via `next/font/google`.
   - Set `<html lang={locale}>` and font CSS variables.
   - Wrap children in `NextIntlClientProvider` with `messages` from `getMessages()`.
6. Create `app/[locale]/page.tsx` (placeholder "Game Board" text for now).
7. Create `app/page.tsx`: redirect `/` to `/en`, preserving `?seed=` and `&wild=` query params.
8. Create `src/proxy.ts` with `createMiddleware` from next-intl for locale negotiation.
9. Create `lib/navigation.ts` with `createNavigation` wrapper for typed navigation.
10. Update `tailwind.config.ts`:
    - Import `type { Config } from "tailwindcss"`.
    - Extend `theme.fontFamily` with `sans` and `ethiopic`.
    - Use `export default config` (ESM style).
11. Create `hooks/useGameSeed.ts`: parse `?seed=` (integer) and `&wild=` (1-13) from URL with validation.
12. Create `scripts/check-i18n-parity.ts` with recursive flattening and placeholder comparison.
13. Add `"check-i18n": "tsx scripts/check-i18n-parity.ts"` and `"pretest": "pnpm check-i18n"` to package.json.

**Tests:**
- Unit test: render a component with `useTranslations`, verify English and Amharic strings render correctly.
- CI check: `pnpm check-i18n` passes (identical keys and placeholders).
- Manual: visit `/en` and `/am`, verify fonts load and lang attribute is set.
- Test `useGameSeed` hook with various query strings, verify validation.

**Files:**
- `i18n/request.ts`
- `messages/en.json`, `messages/am.json`
- `app/[locale]/layout.tsx`, `app/[locale]/page.tsx`, `app/page.tsx`
- `src/proxy.ts`, `lib/navigation.ts`
- `next.config.ts`, `tailwind.config.ts`
- `hooks/useGameSeed.ts`, `hooks/__tests__/useGameSeed.test.ts`
- `scripts/check-i18n-parity.ts`
- `package.json`

---

## Task 2: Store + turn loop (tests first, no UI)

**Satisfies:** Requirement 1 (all criteria)

**Implementation:**
1. Create `src/store/game-store.ts` with Zustand store wrapping `reduce`.
2. Implement state shape from design.md: `gameState: GameState | null`, `selectedCardPosition`, `aiThinkingTimerId`, dialogs, settings.
3. Implement actions: `newGame`, `replayGame`, `drawFromDeck`, `drawFromDiscard`, `swapCards`, `autoGroup`, `discard`, `declare`, `confirmDeclare`, `checkHand`.
4. Implement AI scheduling: `_scheduleAiTurn` (600ms delay, track timer ID), `_playAiTurn` (verify seed/turnCount, try/catch playAiTurn, clear timer), `_clearAiTimer`.
5. **Clear selection:** After any card-moving action, set `selectedCardPosition = null`.
6. **Clear timer:** `newGame` and `replayGame` call `_clearAiTimer` before creating new state.
7. Implement helper: `_getCardAtPosition(pos: CardPosition): Card | null`.
8. Implement localStorage persistence for settings (try/catch wrapper, no `window` access inside actions).
9. Export hook selectors: `useGameState`, `useCurrentPhase`, `useWildRank`, `useTurnCount`, `useCanDraw`, `useCanDiscard`, `useCanDeclare`, `useHumanHand`, `useDiscardHistory`, `useOpponentPickedCards`, `useAiThinking`, `useShowResult`, `useAiReasoningVisible`.

**Tests (Vitest, `src/store/game-store.test.ts`):**
- `newGame()` creates initial state with valid wildRank.
- `drawFromDeck()` dispatches `DRAW_DECK`, updates state, clears `selectedCardPosition`.
- After human `discard()`, if `currentPlayer` becomes `'ai'`, `aiThinkingTimerId` is set.
- **Fake timers:** Use `vi.useFakeTimers()` to test `_scheduleAiTurn`, advance time, verify `_playAiTurn` called.
- **New game during delay:** Call `newGame()` while timer is active, verify old timer is cleared and new game starts.
- `_playAiTurn()` calls `playAiTurn` with correct profile and seeded RNG (seed + turnCount).
- **Failed playAiTurn:** Mock `playAiTurn` to throw error, verify state unchanged and timer cleared.
- Same seed produces same AI decisions (run `_playAiTurn` twice with same seed/turnCount, verify state matches).
- `replayGame()` resets to same seed, clears timer.
- `checkHand()` calls `evaluateDeclaration`, does not change `gameState`.
- Settings persist to localStorage (mock `localStorage.setItem`).
- Hook selectors: test `useCanDraw`, `useDiscardHistory`, `useShowResult` return correct values.

**Files:**
- `src/store/game-store.ts`
- `src/store/game-store.test.ts`

---

## Task 3: Card component

**Satisfies:** Requirement 3 (all criteria)

**Implementation:**
1. Create `src/components/Card.tsx`:
   - Props: `card: Card`, `badges?: Badge[]`, `selected?: boolean`, `onClick?: () => void`, `ariaLabel: string`, `faceDown?: boolean`.
   - **Face-down variant:** if `faceDown`, show card back pattern, **no rank/suit in DOM**, aria-label is `ariaLabel` (should be generic like "Face-down card").
   - Rank symbol (A, K, Q, J, 10..2) and suit symbol (♥ ♦ ♣ ♠) for face-up cards.
   - Show joker marker for `isPrintedJoker`, wild marker for `isWildJoker`.
   - Red suits (hearts, diamonds) use red text, black suits (clubs, spades) use black text.
   - Button element with `aria-label={ariaLabel}`, `aria-pressed={selected}`.
   - Min tap target: 44x44px (Tailwind: `min-h-[44px] min-w-[44px]`).
   - Render `badges` prop as overlay (empty array in this milestone), type: `Badge[]` where `Badge = { token: string; labelKey: string }`.
2. Create helper function `getCardAriaLabel(card: Card, t: TFunction): string` in `src/components/card-helpers.ts`:
   - Printed joker: `t('printed_joker_label')`.
   - Wild joker: `t('wild_card_label', { rank: t(RANK_KEYS[card.rank]), suit: t(\`suit_${card.suit}\`) })`.
   - Natural: `t('card_label', { rank: t(RANK_KEYS[card.rank]), suit: t(\`suit_${card.suit}\`) })`.
   - **RANK_KEYS:** `Record<number, string>` mapping 0-13 to message keys.

**Tests (`src/components/__tests__/Card.test.tsx`):**
- Renders natural card with rank and suit symbol.
- Renders printed joker with joker marker.
- Renders wild joker with wild marker.
- **Face-down card:** `faceDown={true}` renders card back, no rank/suit text in DOM, aria-label is "Face-down card" (generic, not specific card).
- aria-label is correct for each card type (printed joker, wild joker, natural).
- Button is keyboard focusable (tab key).
- Selected state shows visual indicator and `aria-pressed="true"`.
- Min size is 44x44px (snapshot or computed style check).

**Files:**
- `src/components/Card.tsx`
- `src/components/card-helpers.ts`
- `src/components/__tests__/Card.test.tsx`

---

## Task 4: Slots and hand layout

**Satisfies:** Requirement 2 (parts 2, 6), Requirement 5 (parts 3, 4)

**Implementation:**
1. Create `src/components/Slot.tsx`:
   - Props: `cards: Card[]`, `slotIndex: 0 | 1 | 2 | 3`, `selectedPosition: CardPosition | null`, `onCardClick: (position: CardPosition) => void`.
   - Render slot label: `t('slot_label', { number: slotIndex + 1 })`.
   - Render 3 or 4 Card components in a row.
   - Each card `onClick` calls `onCardClick({ slot: slotIndex, index: cardIndex })`.
   - **No meld validity indicator in M2a** (removed checkmark and classifyMeld, coach will handle this in M3).
2. Create `src/components/PlayerHand.tsx`:
   - Props: `gameState: GameState`, `selectedPosition: CardPosition | null`, `onCardClick: (position: CardPosition) => void`, `onAutoGroup: () => void`.
   - Render 4 Slot components (sizes 3, 3, 3, 4).
   - Render DrawnCardSlot: label `t('drawn_card')`, single Card or empty placeholder.
   - Render "Auto-group" button: `onClick={onAutoGroup}`, always enabled (requirement 6.2).
   - Responsive layout: stack vertically on mobile (<640px), horizontal on tablet/desktop.

**Tests:**
- Slot renders 3 cards for slot 0, 4 cards for slot 3.
- Slot label is "Slot 1", "Slot 2", etc.
- Card click calls `onCardClick` with correct position `{ slot, index }`.
- **No meld validity tests in M2a** (coach feature).
- PlayerHand renders 4 slots + drawn card slot + Auto-group button.
- Auto-group button click calls `onAutoGroup`.

**Files:**
- `src/components/Slot.tsx`
- `src/components/PlayerHand.tsx`
- `src/components/__tests__/Slot.test.tsx`
- `src/components/__tests__/PlayerHand.test.tsx`

---

## Task 5: Piles and opponent area

**Satisfies:** Requirement 2 (parts 1, 3, 4, 5)

**Implementation:**
1. Create `src/components/Piles.tsx`:
   - Props: `gameState: GameState`, `onDrawDeck: () => void`, `onDrawDiscard: () => void`, `canDraw: boolean`.
   - Stock: show card-back icon + badge with `t('stock_count', { count: stock.length })`.
   - DiscardPile: show top card large (call `Card` component), below it a horizontal scrollable strip of `useDiscardHistory()` (last 10 cards, oldest left), each with who-discarded indicator.
   - If `canDraw`, both piles are clickable buttons; otherwise, visually inactive (opacity 50%, `aria-disabled="true"`).
2. Update `src/components/GameBoard.tsx` to connect Piles with `canDraw={useCanDraw()}`.
3. Create `src/components/OpponentArea.tsx`:
   - Props: `opponentHandCount: number`, `pickedFromDiscard: Card[]`, `discarded: Card[]`.
   - Render `opponentHandCount` face-down cards in a row (use `Card` with `faceDown={true}`, aria-label from `t('card_face_down')`).
   - Below, render "Public tells" section:
     - Label: `t('ai_picked_discard')` + horizontal list of `pickedFromDiscard` cards (highlighted border).
     - Label: `t('ai_discarded')` + horizontal list of `discarded` cards.

**Tests:**
- Stock shows correct count.
- DiscardPile shows top card and history strip with who-discarded markers.
- When `canDraw` is false, both piles are disabled.
- Click handlers are called only when `canDraw` is true.
- OpponentArea renders correct number of face-down cards (not full aiHand array).
- Face-down cards have generic aria-label (not specific card).
- Public tells render picked and discarded cards with correct labels.

**Files:**
- `src/components/Piles.tsx`
- `src/components/OpponentArea.tsx`
- `src/components/__tests__/Piles.test.tsx`
- `src/components/__tests__/OpponentArea.test.tsx`

---

## Task E1: Engine patch - SWAP in DRAW phase

**Satisfies:** Requirement 6 (part 2) - engine extension

**Implementation:**
1. Extend `src/engine/reducer.ts` `handleSwap` to allow SWAP in DRAW phase when `currentPlayer === 'human'`.
2. Current implementation only allows SWAP in DISCARD phase.
3. Change: if `state.phase === 'DRAW' && state.currentPlayer === 'human'`, allow swap (no drawnCard exists, so only slot-to-slot swaps).
4. Add phase and player checks with appropriate error codes.

**Tests (`src/engine/reducer.test.ts`):**
- SWAP in DRAW phase with human player: succeeds, swaps two slot cards.
- SWAP in DRAW phase with AI player: fails with `WRONG_PLAYER`.
- SWAP in DISCARD phase: existing tests still pass.
- SWAP with invalid position in DRAW phase: fails with `INVALID_POSITION`.

**Files:**
- `src/engine/reducer.ts` (small change to `handleSwap`)
- `src/engine/reducer.test.ts` (new tests)

---

## Task E2: Engine patch - AUTO_ARRANGE with drawn card

**Satisfies:** Requirement 6 (part 2) - engine extension

**Implementation:**
1. Extend `src/engine/reducer.ts` `handleAutoArrange` to handle 14 cards (humanSlots + drawnCard).
2. Current implementation only arranges 13 cards from humanSlots.
3. Change: if `state.drawnCard !== null`, include it in the arrangement.
4. Call `arrangeHand` with 14 cards (flat + drawnCard), write result slots and drawnCard back to state.

**Tests (`src/engine/reducer.test.ts`):**
- AUTO_ARRANGE with 13 cards (no drawnCard): existing behavior, slots rearranged.
- AUTO_ARRANGE with 14 cards (drawnCard present): slots + drawnCard rearranged, best discard in drawnCard position.
- Use fixture from rummy-rules.md: hand A + `KC` -> slots valid, `4C` in drawnCard.

**Files:**
- `src/engine/reducer.ts` (small change to `handleAutoArrange`)
- `src/engine/reducer.test.ts` (new tests)

---

## Task 6: Tap-to-swap logic

**Satisfies:** Requirement 5 (all criteria)

**Depends on:** Task E1 (SWAP in DRAW phase)

**Implementation:**
1. Update `src/store/game-store.ts`:
   - Add `selectCard(position: CardPosition | null)` action.
   - Update store to track `selectedCardPosition`.
   - When a card is clicked:
     - If no card is selected, set `selectedCardPosition = position`.
     - If same card is clicked, clear `selectedCardPosition = null`.
     - If different card is clicked, call `swapCards(selectedCardPosition, position)`, then clear selection.
2. Update `src/components/PlayerHand.tsx` to highlight selected card.
3. Add `aria-live="polite"` region that announces "Selected {card label}" when selection changes.

**Tests:**
- Click card A, verify `selectedCardPosition` is set.
- Click card B, verify `swapCards(A, B)` is called and selection is cleared.
- Click card A again, verify selection is cleared without swapping.
- Aria-live region announces selection.

**Files:**
- `src/store/game-store.ts` (update)
- `src/components/PlayerHand.tsx` (update)
- `src/store/game-store.test.ts` (new tests)

---

## Task 7: Draw actions

**Satisfies:** Requirement 4 (all criteria)

**Implementation:**
1. Update `src/components/Piles.tsx`:
   - Connect `onDrawDeck` to store's `drawFromDeck()`.
   - Connect `onDrawDiscard` to store's `drawFromDiscard()`.
   - Pass `canDraw = useCanDraw()` from GameBoard.
2. Store actions `drawFromDeck` and `drawFromDiscard` dispatch `DRAW_DECK` / `DRAW_DISCARD` to reducer.
3. After draw, phase becomes `DISCARD` and `drawnCard` is set.

**Tests:**
- When `useCanDraw()` is true, both piles are enabled.
- When `useCanDraw()` is false, both piles are disabled.
- Click stock, verify `DRAW_DECK` is dispatched and `drawnCard` is set.
- Click discard pile, verify `DRAW_DISCARD` is dispatched and top card moves to `drawnCard`.
- If stock is empty and engine ends round as draw, result dialog is shown.

**Files:**
- `src/components/Piles.tsx` (update)
- `src/store/game-store.ts` (update)
- `src/components/__tests__/Piles.test.tsx` (new tests)
- `src/store/game-store.test.ts` (new tests)

---

## Task 8: Auto-group button

**Satisfies:** Requirement 6 (all criteria)

**Depends on:** Task E2 (AUTO_ARRANGE with drawn card)

**Implementation:**
1. Store action `autoGroup()` dispatches `AUTO_ARRANGE`.
2. Engine now supports `AUTO_ARRANGE` in both DRAW and DISCARD phases (Task E2).
3. Store updates `gameState` with the result from reducer.

**Tests:**
- In DRAW phase with 13 cards, Auto-group rearranges slots (no drawn card).
- In DISCARD phase with 14 cards, Auto-group places best discard candidate in `drawnCard`.
- Use fixture from rummy-rules.md: hand A + `KC` -> slots should be valid melds, `drawnCard` should be `4C`.
- Auto-group never ends the game or changes `turnCount`.

**Files:**
- `src/store/game-store.ts` (update)
- `src/engine/reducer.ts` (update if needed, with test)
- `src/store/game-store.test.ts` (new tests)

---

## Task 9: Discard and declare dialogs

**Satisfies:** Requirement 7 (all criteria)

**Implementation:**
1. Create `src/components/ActionButtons.tsx`:
   - Props: `canDiscard: boolean`, `canDeclare: boolean`, `onDiscard: () => void`, `onDeclare: () => void`, `onCheckHand: () => void`.
   - "Discard" button: enabled when `canDiscard`, calls `onDiscard`.
   - "Declare" button: enabled when `canDeclare`, calls `onDeclare`.
   - "Check my hand" button: always enabled, calls `onCheckHand`.
2. Create `src/components/ConfirmDialog.tsx`:
   - Props: `open: boolean`, `onConfirm: () => void`, `onCancel: () => void`.
   - Modal dialog with title: `t('confirm_declare_title')`, body: `t('confirm_declare_body')` (mentions 80 points).
   - Buttons: `t('confirm')` / `t('cancel')`.
   - Focus trap, Escape key calls `onCancel`.
3. Store actions:
   - `discard(cardId?: string)`: if no cardId, use `drawnCard.id`. Dispatch `DISCARD`.
   - `declare(cardId?: string)`: set `showConfirmDeclare = true`.
   - `confirmDeclare()`: dispatch `DECLARE`, set `showConfirmDeclare = false`.
   - `checkHand()`: call `evaluateDeclaration(currentSlots)`, set `showCheckHandResult = { valid, reasons }`.
4. Update `src/components/GameBoard.tsx` to render `ConfirmDialog` and check-hand result message.

**Tests:**
- Discard button is disabled in DRAW phase.
- Discard with no selection uses `drawnCard.id`.
- Discard with selection uses selected card id.
- Declare button opens confirmation dialog.
- Confirm in dialog dispatches `DECLARE` and shows result dialog if game ends.
- Check hand shows result without changing state.

**Files:**
- `src/components/ActionButtons.tsx`
- `src/components/ConfirmDialog.tsx`
- `src/store/game-store.ts` (update)
- `src/components/__tests__/ActionButtons.test.tsx`
- `src/components/__tests__/ConfirmDialog.test.tsx`
- `src/store/game-store.test.ts` (new tests)

---

## Task 10: Result dialog

**Satisfies:** Requirement 8 (all criteria)

**Implementation:**
1. Create `src/components/ResultDialog.tsx`:
   - Props: `result: RoundResult`, `aiHand: Card[]`, `wildRank: number`, `onNewGame: () => void`, `onReplay: () => void`.
   - **Native `<dialog>` element** with `showModal()` called when `result !== null`.
   - Show winner: `t('result_win')`, `t('result_lose')`, or `t('result_draw')`.
   - Show scores: `t('score_you', { score: result.humanScore })`, `t('score_opponent', { score: result.aiScore })`.
   - Show declarer: `t('declared_by', { player: result.declarer === 'human' ? t('you') : t('opponent') })`.
   - If `result.declarationResult.valid === false`, list all `result.declarationResult.reasons` using `DECLARATION_REASON_KEYS` map:
     - For `INVALID_MELD`, include slot index: `t('reason_invalid_meld_slot', { slot: reason.slotIndex + 1 })`.
   - Reveal opponent's final hand: call `arrangeHand(aiHand)`, render 4 slots (read-only, no interaction).
   - **Buttons: "New game"** calls `onNewGame` with new seed, **"Replay"** calls `onReplay` with same seed.
   - **Escape key closes dialog** (via `dialog.onCancel` -> `dialog.close()`).
2. Update `src/components/GameBoard.tsx`: when `useShowResult()` is true, call `resultDialogRef.current?.showModal()`.

**Tests:**
- ResultDialog shows correct winner, scores, declarer.
- Invalid declaration shows all reason codes, correctly translated using exhaustive map.
- Opponent hand is revealed with 4 slots (from `arrangeHand`).
- "New game" calls `onNewGame` with new seed.
- "Replay" calls `onReplay` with same seed.
- **Escape key closes dialog:** simulate `Escape` press, verify `dialog.close()` called.
- Native `<dialog>` focus trap works (browser built-in).

**Files:**
- `src/components/ResultDialog.tsx`
- `src/components/__tests__/ResultDialog.test.tsx`
- `src/components/GameBoard.tsx` (update)
- `src/store/game-store.ts` (update)

---

## Task 11: Settings panel and localStorage

**Satisfies:** Requirement 9 (parts 2, 4, 5, 6)

**Implementation:**
1. Create `src/components/Settings.tsx`:
   - Props: `settings: { difficulty, showAiReasoning }`, `onSetDifficulty: (d) => void`, `onSetShowAiReasoning: (show) => void`, `currentLocale: string`.
   - Language switch: use `Link` from `lib/navigation.ts` or `useRouter().push` to change route to `/en` or `/am`, **preserving `?seed=` and `&wild=` query params**.
   - Difficulty: radio buttons "Easy" / "Normal" / "Hard", default "Normal".
   - "Show AI reasoning" toggle: checkbox, default off.
   - Settings button in GameBoard opens/closes this panel.
2. Store actions:
   - `setDifficulty(difficulty)`: update `settings.difficulty`, write to localStorage `'rummy-settings'` (try/catch, no window access in action).
   - `setShowAiReasoning(show)`: update `settings.showAiReasoning`, write to localStorage.
   - On store init, read from localStorage, fallback to defaults if unavailable (try/catch).
3. AI reasoning visibility:
   - Hook selector `useAiReasoningVisible()`: if `settings.showAiReasoning`, return all `tellLog` entries; otherwise, only return events where `reasonVisible` was already true (none in M2a by default).
   - In OpponentArea, if reasoning is visible, show reason next to each tell: `t(DRAW_REASON_KEYS[event.reason])` or `t(DISCARD_REASON_KEYS[event.reason])`.

**Tests:**
- Language switch changes route without resetting game, preserves `?seed=` query.
- Difficulty setting persists to localStorage (mock `localStorage.setItem`).
- Show AI reasoning toggle persists to localStorage.
- When reasoning is on, tell reasons are visible in OpponentArea (use exhaustive reason maps).
- When reasoning is off, tell reasons are hidden during play.
- Store initializes with defaults if localStorage is unavailable (mock localStorage to throw).

**Files:**
- `src/components/Settings.tsx`
- `src/components/__tests__/Settings.test.tsx`
- `src/store/game-store.ts` (update)
- `src/components/GameBoard.tsx` (update)
- `src/components/OpponentArea.tsx` (update)
- `src/store/game-store.test.ts` (new tests)

---

## Task 12: GameBoard integration and StatusBar

**Satisfies:** Requirement 2 (part 1), Requirement 1 (part 4)

**Implementation:**
1. Create `src/components/StatusBar.tsx`:
   - Props: `phase: Phase`, `currentPlayer: Player`, `turnCount: number`, `wildRank: number`, `aiThinking: boolean`.
   - Show current phase: `t('phase_draw')`, `t('phase_discard')`, `t('phase_over')`.
   - Show whose turn: `t('your_turn')` or `t('opponent_turn')`.
   - Show turn count and wild rank: `t('turn_count', { count })`, `t('wild_rank', { rank })`.
   - If `aiThinking`, show `t('opponent_thinking')` with a spinner or "thinking" indicator.
2. Create `src/components/GameBoard.tsx`:
   - Use `useGameState()`, `useGameSeed()`, and other hook selectors to read state.
   - **Loading state:** while `gameState === null`, show `t('loading')` with spinner.
   - **Initialization:** `useEffect` with StrictMode guard (ref to track if already initialized) calls `newGame(seed, wild)` from `useGameSeed()` on mount.
   - Render all components: StatusBar, OpponentArea, Piles, PlayerHand, ActionButtons, ConfirmDialog, ResultDialog, Settings.
   - Wire all click handlers to store actions.
   - "use client" directive at top.
3. Update `app/[locale]/page.tsx` to render `<GameBoard />`.
4. While `useAiThinking()` is true, disable all player controls (draw, swap, discard, declare buttons).

**Tests:**
- StatusBar shows correct phase, turn, wild rank.
- When `aiThinking` is true, StatusBar shows "Opponent is thinking" and all controls are disabled.
- **Loading state:** when `gameState` is null, GameBoard shows loading indicator.
- **Initialization:** GameBoard calls `newGame` on mount with seed from URL (mock `useGameSeed`).
- **StrictMode guard:** mock React.StrictMode double-effect, verify `newGame` called only once.
- GameBoard integrates all components, full turn flow works (draw, swap, discard, AI turn, declare, result).

**Files:**
- `src/components/StatusBar.tsx`
- `src/components/GameBoard.tsx`
- `src/components/__tests__/StatusBar.test.tsx`
- `src/components/__tests__/GameBoard.test.tsx`
- `app/[locale]/page.tsx` (update)

---

## Task 13: Key parity CI check

**Satisfies:** Requirement 9 (part 7)

**Implementation:**
1. CI workflow file `.github/workflows/ci.yml` already runs `pnpm test`.
2. `package.json` already has `"pretest": "pnpm check-i18n"` (from Task 1).
3. Verify that `scripts/check-i18n-parity.ts` works: add a key to `en.json` only, run `pnpm check-i18n`, verify it fails with the missing key listed.
4. Remove the extra key, verify check passes.
5. Add a test in `scripts/__tests__/check-i18n-parity.test.ts` (optional, but good practice):
   - Mock `en.json` and `am.json`, verify check detects missing keys.

**Tests:**
- Manual: add key to one file, run `pnpm check-i18n`, verify failure.
- Manual: restore parity, run `pnpm check-i18n`, verify success.
- CI: `pnpm test` runs the check before tests.

**Files:**
- `.github/workflows/ci.yml` (verify exists, no change needed)
- `package.json` (verify `pretest` script exists)
- `scripts/check-i18n-parity.ts` (already created in Task 1)
- `scripts/__tests__/check-i18n-parity.test.ts` (optional)

---

## Summary

15 tasks total (2 engine patches + 13 UI/integration tasks), committed in order. Each task includes:
- Implementation (small, focused)
- Tests (unit tests, component tests)
- Satisfies specific requirements
- Passes all quality gates before commit

After Task 13, the game is fully playable in English and Amharic using tap interaction, with AI opponent, declaration, and result dialog. M2b will add drag-and-drop, motion, accessibility audit, and E2E tests.
