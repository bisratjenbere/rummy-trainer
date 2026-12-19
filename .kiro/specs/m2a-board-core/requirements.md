# Requirements Document: Milestone 2a - Board Core

## Introduction

Build the playable board for the 13-Card Rummy (3+3+3+4) Strategy Trainer on top of the finished engine (`src/engine`) and AI (`src/ai`). The player can play a full game against the AI, organise their hand into the four slots, auto-group, declare, and read the result, in English and Amharic.

The X-Ray Coach (hints and badges) is **Milestone 3**. This milestone only leaves clean places for it to plug in.

All rules come from:
#[[file:.kiro/steering/rummy-rules.md]]
Architecture and stack come from:
#[[file:.kiro/steering/tech.md]]
#[[file:.kiro/steering/nextjs-conventions.md]]
#[[file:.kiro/steering/i18n.md]]

**Scope:** This spec covers **[M2a]** requirements only: working game, tap interaction, English and Amharic. Requirements tagged **[M2b]** (drag-and-drop, motion, full accessibility pass, end-to-end tests) are in a separate spec: `m2b-board-polish`.

**Stack:** Next.js 16.x App Router, TypeScript strict, Tailwind, Zustand, next-intl, Vitest + React Testing Library.

**Out of scope:** coach hints and badges (M3), drills and stats (M4), accounts, networking, sound, drag-and-drop (M2b), motion (M2b), Playwright E2E (M2b).

---

## Requirements

### Requirement 1 [M2a]: Game store and turn loop

**User Story:** As a player, I want the game to run by itself between my moves, so that I only make decisions.

#### Acceptance Criteria

1. THE system SHALL keep the whole game in one Zustand store that wraps the engine `reduce`; the UI SHALL NOT change game state any other way.
2. WHEN the player triggers an action THEN the store SHALL call `reduce(state, action)`; IF the result is `{ ok: false }` THEN the store SHALL keep the state unchanged and expose the error code to the UI.
3. WHEN the human discards and the phase becomes the AI's turn THEN the store SHALL, after a short delay (about 600 ms), run `playAiTurn` with the selected profile and an RNG created from `createRng(seed + turnCount)`.
4. WHILE the AI is playing THEN the UI SHALL disable the player's controls and show a localized "Opponent is thinking" status.
5. THE store SHALL NOT use `Math.random`, `Date.now` or `new Date()` to make game decisions. A new game seed MAY come from the clock in the UI layer only, and SHALL be stored in state so the game is reproducible.
6. WHEN the URL contains `?seed=<number>` (and optionally `&wild=<1-13>`) THEN the system SHALL start the game with that seed, so a game can be replayed or shared.
7. THE store SHALL expose `newGame(seed?, profile?)`, `dispatch(action)`, and read-only selectors; engine functions SHALL be memoised and not recomputed on every render.

### Requirement 2 [M2a]: Board layout

**User Story:** As a player, I want to see everything I need at a glance, so that I can decide quickly.

#### Acceptance Criteria

1. THE board SHALL show: the stock (with remaining count), the discard pile (top card large, history strip), the wild rank, whose turn it is and the current phase, the opponent area, and the player's hand.
2. THE player's hand SHALL show four slots of sizes 3, 3, 3 and 4 plus one separate "drawn card" position.
3. THE opponent area SHALL show 13 face-down cards and the opponent's public actions: each card they discarded and each card they picked from the discard pile.
4. WHEN the opponent picks from the discard pile THEN the UI SHALL show that card clearly highlighted as a public tell.
5. THE discard history SHALL show every discarded card in order, marked by who discarded it.
6. THE layout SHALL work from 360 px wide screens up to desktop with no horizontal page scrolling, and every tap target SHALL be at least 44 x 44 px.

### Requirement 3 [M2a]: Card component

**User Story:** As a player, I want cards that are easy to read in both colour and shape, so that nothing depends on colour alone.

#### Acceptance Criteria

1. A card SHALL show its rank and suit symbol (A K Q J 10..2, ♥ ♦ ♣ ♠) and a face-down variant.
2. Printed jokers and wild-rank cards SHALL show a clear joker or wild marker.
3. Every card SHALL be a keyboard-focusable button with an `aria-label` from the dictionary (for example "6 of hearts"), built from translated suit and rank names.
4. The card component SHALL accept an optional `badges` prop (empty in this milestone) for the Milestone 3 coach, and SHALL NOT import from `src/coach`.
5. Red and black suits SHALL stay distinguishable without colour (symbol shape is always shown).

### Requirement 4 [M2a]: Drawing

**User Story:** As a player, I want to choose where to draw from, so that I can practise the pickup decision.

#### Acceptance Criteria

1. WHILE it is the player's DRAW phase THEN the stock and the top discard SHALL be tappable; WHEN tapped THEN the store SHALL dispatch `DRAW_DECK` or `DRAW_DISCARD`.
2. WHILE it is not the player's DRAW phase THEN both piles SHALL be visibly inactive.
3. WHEN a card is drawn THEN it SHALL appear in the drawn-card position and the phase indicator SHALL change to DISCARD.
4. IF the stock is empty and the engine ends the round as a draw THEN the UI SHALL show the draw result.

### Requirement 5 [M2a]: Arranging cards by tap

**User Story:** As a player, I want to arrange my hand without dragging, so that it works well on a phone.

#### Acceptance Criteria

1. WHEN the player taps a card and then taps another card position (a slot card or the drawn-card position) THEN the store SHALL dispatch `SWAP` for the two positions.
2. WHEN a card is selected THEN the UI SHALL show a visible selected state and announce it to screen readers; tapping the same card again SHALL clear the selection.
3. THE UI SHALL never show a state with more than 13 cards in the slots, or an empty slot position.
4. THE slots SHALL show a localized label and, when the slot's cards form a valid meld, no coach hint is shown in this milestone (coach arrives in Milestone 3).

### Requirement 6 [M2a]: Auto-group

**User Story:** As a player, I want one button to sort my hand into the best layout, so that I can focus on strategy.

#### Acceptance Criteria

1. WHEN the player presses Auto-group THEN the store SHALL dispatch the engine `AUTO_ARRANGE` action and the slots SHALL update to the `arrangeHand` result.
2. THE Auto-group button SHALL work in both the player's DRAW and DISCARD phases. IF the engine currently rejects `AUTO_ARRANGE` in the DRAW phase THEN the engine SHALL be extended with a small, tested change (its own commit) to allow it for the human seat.
3. WHEN the player's hand has 14 cards (a drawn card exists) THEN Auto-group SHALL place the engine's chosen discard candidate in the drawn-card position, and the player SHALL still choose the actual discard.
4. Auto-group SHALL NOT end the game or change the turn.

### Requirement 7 [M2a]: Discarding and declaring

**User Story:** As a player, I want to discard or declare safely, so that a mistake teaches me instead of surprising me.

#### Acceptance Criteria

1. WHILE it is the player's DISCARD phase THEN WHEN the player selects a card and presses Discard THEN the store SHALL dispatch `DISCARD` with that card's id; WHEN no card is selected THEN Discard SHALL discard the drawn card.
2. WHEN the player presses Declare THEN the UI SHALL show a localized confirmation dialog stating that a wrong declaration costs 80 points; the finishing card SHALL be the selected card, or the drawn card if none is selected.
3. WHEN the player confirms THEN the store SHALL dispatch `DECLARE` with the finishing card id.
4. THE Declare and Discard buttons SHALL be disabled outside the player's DISCARD phase.
5. [Should] WHEN the player presses "Check my hand" THEN the UI SHALL call `evaluateDeclaration` on the current slots and show the result and reason codes in a localized message WITHOUT ending the game or changing state.

### Requirement 8 [M2a]: Result screen

**User Story:** As a player, I want a clear explanation of how the round ended, so that I learn from it.

#### Acceptance Criteria

1. WHEN the phase is `GAME_OVER` THEN the UI SHALL show a result dialog with: the winner (or draw), both scores, and who declared.
2. IF a declaration failed THEN the dialog SHALL list every reason code translated: `WRONG_SLOT_SIZES`, `INVALID_MELD` (with the slot number), `NO_PURE_SEQUENCE`, `NEED_SECOND_SEQUENCE`.
3. THE dialog SHALL reveal the opponent's final hand, arranged with `arrangeHand`.
4. THE dialog SHALL offer New game (new seed) and Replay (same seed).
5. THE dialog SHALL be keyboard accessible, trap focus while open and return focus afterwards.

### Requirement 9 [M2a]: Language and settings

**User Story:** As an Amharic- or English-speaking player, I want the whole interface in my language, so that I can learn comfortably.

#### Acceptance Criteria

1. THE app SHALL provide routes `/en` and `/am`; every visible string and `aria-label` SHALL come from `messages/{en,am}.json` through next-intl, and the `<html lang>` attribute SHALL match.
2. A language switch SHALL change the route without resetting an unfinished game.
3. THE Amharic layout SHALL use Noto Sans Ethiopic via `next/font`, and no text SHALL overflow or be cut off in either language.
4. THE settings panel SHALL offer: AI difficulty (Easy / Normal / Hard, default Normal) and a "Show AI reasoning" toggle (default off). Changing difficulty SHALL apply to the next AI turn.
5. WHEN "Show AI reasoning" is on THEN the UI SHALL show each opponent move's translated reason from `aiState.tellLog` next to that move; WHEN off THEN reasons SHALL stay hidden until the result dialog.
6. THE app SHALL remember language, difficulty and the reasoning toggle in `localStorage`, wrapped in try/catch, and SHALL work when storage is unavailable.
7. A CI check SHALL fail if `messages/en.json` and `messages/am.json` do not have identical keys.

---

## Interface keys to add (both languages)

`title`, `new_game`, `replay`, `auto_group`, `check_hand`, `draw_stock`, `draw_discard`, `discard`, `declare`, `confirm_declare_title`, `confirm_declare_body`, `confirm`, `cancel`, `your_turn`, `opponent_turn`, `opponent_thinking`, `phase_draw`, `phase_discard`, `phase_over`, `wild_rank`, `stock_count`, `discard_pile`, `discard_history`, `opponent_hand`, `slot_label`, `drawn_card`, `selected`, `settings`, `language`, `difficulty`, `difficulty_easy`, `difficulty_normal`, `difficulty_hard`, `show_ai_reasoning`, `result_win`, `result_lose`, `result_draw`, `score_you`, `score_opponent`, `declared_by`, `opponent_final_hand`, `suit_hearts`, `suit_diamonds`, `suit_clubs`, `suit_spades`, `joker`, `wild`, `ai_picked_discard`, `ai_discarded`, `ai_declared`, declaration reason keys (`reason_wrong_slot_sizes`, `reason_invalid_meld`, `reason_no_pure_sequence`, `reason_need_second_sequence`), AI reason keys (`ai_reason_wins_now`, `ai_reason_completes_pure`, `ai_reason_deadwood_reduction`, `ai_reason_draw_deck`, `ai_reason_min_deadwood`, `ai_reason_isolated_high_dump`, `ai_reason_feed_avoided`, `ai_reason_safe_dump`, `ai_reason_declare`, `ai_reason_mistake`), and the error codes the store can expose.

Amharic strings need review by a native speaker before release.

---

## Definition of Done

- A full game can be played in English and Amharic using taps only, with Auto-group and a confirmed declaration.
- All tests and gates pass: `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- No game logic lives in a component; components only read the store and dispatch actions.
- No file in `src/components` imports from `src/coach`.
- The CI check for i18n key parity passes.
- Settings persist to localStorage (with try/catch fallback).
- URL seed parameter `?seed=N&wild=M` starts a game with that seed and wild rank.
