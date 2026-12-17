import type {
  GameState,
  Action,
  ActionResult,
  Card,
  Player,
  CardPosition,
  TellEvent,
} from "./types";
import { SLOT_SIZES, MAX_TURNS } from "./constants";
import { createDecks, applyWildRank } from "./cards";
import { createRng, shuffle } from "./rng";
import { arrangeHand } from "./arrange";
import { evaluateDeclaration } from "./declaration";
import { scoreRound } from "./scoring";
import { handScore } from "./partition";

/**
 * Creates the initial game state.
 * Deals 13 cards to humanSlots (sizes [3,3,3,4]), 13 to aiHand (flat),
 * 1 to discard pile, 79 remain in stock.
 * Phase starts at DRAW, turnCount at 1, currentPlayer is human.
 */
export function createInitialState(
  seed: number,
  options?: { wildRank?: number }
): GameState {
  const decks = createDecks();
  const rng = createRng(seed);
  const shuffled = shuffle(decks, rng);

  // Pick wildRank from RNG (1-13) or use provided
  const wildRank =
    options?.wildRank ?? 1 + Math.floor(rng.next() * 13);

  // Apply wild rank to all cards
  const cards = applyWildRank(shuffled, wildRank);

  // Deal: 13 to humanSlots (sizes [3,3,3,4]), 13 to aiHand, 1 to discard, rest to stock
  let idx = 0;
  const humanSlots: [Card[], Card[], Card[], Card[]] = [
    cards.slice(idx, idx + SLOT_SIZES[0]),
    cards.slice(idx + SLOT_SIZES[0], idx + SLOT_SIZES[0] + SLOT_SIZES[1]),
    cards.slice(
      idx + SLOT_SIZES[0] + SLOT_SIZES[1],
      idx + SLOT_SIZES[0] + SLOT_SIZES[1] + SLOT_SIZES[2]
    ),
    cards.slice(
      idx + SLOT_SIZES[0] + SLOT_SIZES[1] + SLOT_SIZES[2],
      idx + SLOT_SIZES[0] + SLOT_SIZES[1] + SLOT_SIZES[2] + SLOT_SIZES[3]
    ),
  ];
  idx += SLOT_SIZES[0] + SLOT_SIZES[1] + SLOT_SIZES[2] + SLOT_SIZES[3];

  const aiHand = cards.slice(idx, idx + 13);
  idx += 13;

  const discardPile = [cards[idx]!];
  idx += 1;

  const stock = cards.slice(idx);

  return {
    humanSlots,
    aiHand,
    stock,
    discardPile,
    drawnCard: null,
    phase: "DRAW",
    currentPlayer: "human",
    turnCount: 1,
    wildRank,
    seed,
    reshuffleCount: 0,
    humanDiscardedHistory: [],
    humanPickedFromDiscardHistory: [],
    aiDiscardedHistory: [],
    aiPickedFromDiscardHistory: [],
    aiState: {
      tellLog: [],
    },
    result: null,
  };
}


export function reduce(state: GameState, action: Action): ActionResult {
  // Check turn cap first
  if (state.turnCount > MAX_TURNS && state.result === null) {
    // End as draw
    const humanHand = state.humanSlots.flat();
    const humanPoints = handScore(humanHand, state.wildRank);
    const aiPoints = handScore(state.aiHand, state.wildRank);

    return {
      ok: true,
      state: {
        ...state,
        result: {
          declarer: "human", // arbitrary, it's a draw
          winner: "draw",
          humanScore: humanPoints,
          aiScore: aiPoints,
          declarationResult: null,
        },
      },
    };
  }

  // Game already ended
  if (state.result !== null) {
    return { ok: false, error: "GAME_OVER" };
  }

  switch (action.type) {
    case "DRAW_DECK":
      return handleDrawDeck(state, action);
    case "DRAW_DISCARD":
      return handleDrawDiscard(state, action);
    case "SWAP":
      return handleSwap(state, action);
    case "DISCARD":
      return handleDiscard(state, action);
    case "DECLARE":
      return handleDeclare(state, action);
    case "AUTO_ARRANGE":
      return handleAutoArrange(state);
    default:
      return { ok: false, error: "UNKNOWN_ACTION" };
  }
}

function handleDrawDeck(
  state: GameState,
  action: { type: "DRAW_DECK"; reason?: string }
): ActionResult {
  if (state.phase !== "DRAW") {
    return { ok: false, error: "WRONG_PHASE" };
  }

  // Check if stock is empty
  if (state.stock.length === 0) {
    // Check if we can reshuffle
    if (state.discardPile.length <= 1) {
      // End as draw
      const humanHand = state.humanSlots.flat();
      const humanPoints = handScore(humanHand, state.wildRank);
      const aiPoints = handScore(state.aiHand, state.wildRank);

      return {
        ok: true,
        state: {
          ...state,
          result: {
            declarer: "human",
            winner: "draw",
            humanScore: humanPoints,
            aiScore: aiPoints,
            declarationResult: null,
          },
        },
      };
    }

    // Reshuffle: keep top card, reshuffle rest with seed + reshuffleCount
    const topCard = state.discardPile[state.discardPile.length - 1]!;
    const toReshuffle = state.discardPile.slice(
      0,
      state.discardPile.length - 1
    );
    const rng = createRng(state.seed + state.reshuffleCount + 1);
    const shuffledStock = shuffle(toReshuffle, rng);

    const newState: GameState = {
      ...state,
      stock: shuffledStock,
      discardPile: [topCard],
      reshuffleCount: state.reshuffleCount + 1,
    };

    // Now draw from the reshuffled stock
    return handleDrawDeck(newState, action);
  }

  const topCard = state.stock[state.stock.length - 1]!;
  const newStock = state.stock.slice(0, state.stock.length - 1);

  let newTellLog = state.aiState.tellLog;
  if (state.currentPlayer === "ai" && action.reason) {
    const tellEvent: TellEvent = {
      turn: state.turnCount,
      type: "PICK",
      cardId: topCard.id,
      reason: action.reason,
      reasonVisible: false,
    };
    newTellLog = [...newTellLog, tellEvent];
  }

  return {
    ok: true,
    state: {
      ...state,
      stock: newStock,
      drawnCard: topCard,
      phase: "DISCARD",
      aiState: {
        ...state.aiState,
        tellLog: newTellLog,
      },
    },
  };
}

function handleDrawDiscard(
  state: GameState,
  action: { type: "DRAW_DISCARD"; reason?: string }
): ActionResult {
  if (state.phase !== "DRAW") {
    return { ok: false, error: "WRONG_PHASE" };
  }

  if (state.discardPile.length === 0) {
    return { ok: false, error: "EMPTY_DISCARD_PILE" };
  }

  const topCard = state.discardPile[state.discardPile.length - 1]!;
  const newDiscardPile = state.discardPile.slice(
    0,
    state.discardPile.length - 1
  );

  let newHumanPickedHistory = state.humanPickedFromDiscardHistory;
  let newAiPickedHistory = state.aiPickedFromDiscardHistory;
  let newTellLog = state.aiState.tellLog;

  if (state.currentPlayer === "human") {
    newHumanPickedHistory = [...newHumanPickedHistory, topCard];
  } else {
    newAiPickedHistory = [...newAiPickedHistory, topCard];
    if (action.reason) {
      const tellEvent: TellEvent = {
        turn: state.turnCount,
        type: "PICK",
        cardId: topCard.id,
        reason: action.reason,
        reasonVisible: false,
      };
      newTellLog = [...newTellLog, tellEvent];
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      discardPile: newDiscardPile,
      drawnCard: topCard,
      phase: "DISCARD",
      humanPickedFromDiscardHistory: newHumanPickedHistory,
      aiPickedFromDiscardHistory: newAiPickedHistory,
      aiState: {
        ...state.aiState,
        tellLog: newTellLog,
      },
    },
  };
}

function handleSwap(
  state: GameState,
  action: {
    type: "SWAP";
    positionA: CardPosition;
    positionB: CardPosition;
  }
): ActionResult {
  if (state.phase !== "DISCARD") {
    return { ok: false, error: "WRONG_PHASE" };
  }

  const getCard = (pos: CardPosition): Card | null => {
    if (pos === "drawn") {
      return state.drawnCard;
    }
    const slot = state.humanSlots[pos.slot];
    if (!slot) return null;
    return slot[pos.index] ?? null;
  };

  const cardA = getCard(action.positionA);
  const cardB = getCard(action.positionB);

  if (!cardA || !cardB) {
    return { ok: false, error: "INVALID_POSITION" };
  }

  const setCard = (
    pos: CardPosition,
    card: Card,
    slots: readonly [
      readonly Card[],
      readonly Card[],
      readonly Card[],
      readonly Card[]
    ],
    drawn: Card | null
  ): {
    slots: [Card[], Card[], Card[], Card[]];
    drawn: Card | null;
  } => {
    if (pos === "drawn") {
      return { slots: slots.map((s) => [...s]) as [Card[], Card[], Card[], Card[]], drawn: card };
    }
    const newSlots = slots.map((s, i) =>
      i === pos.slot ? s.map((c, j) => (j === pos.index ? card : c)) : [...s]
    ) as [Card[], Card[], Card[], Card[]];
    return { slots: newSlots, drawn };
  };

  let { slots, drawn } = { slots: state.humanSlots, drawn: state.drawnCard };
  ({ slots, drawn } = setCard(action.positionA, cardB, slots, drawn));
  ({ slots, drawn } = setCard(action.positionB, cardA, slots, drawn));

  return {
    ok: true,
    state: {
      ...state,
      humanSlots: slots,
      drawnCard: drawn,
    },
  };
}

function handleDiscard(
  state: GameState,
  action: { type: "DISCARD"; cardId?: string; reason?: string }
): ActionResult {
  if (state.phase !== "DISCARD") {
    return { ok: false, error: "WRONG_PHASE" };
  }

  if (!state.drawnCard) {
    return { ok: false, error: "NO_DRAWN_CARD" };
  }

  let cardToDiscard: Card = state.drawnCard;
  let newHumanSlots = state.humanSlots.map((s) => [...s]) as [
    Card[],
    Card[],
    Card[],
    Card[]
  ];
  let newAiHand = [...state.aiHand];

  if (action.cardId) {
    // Discard the named card, drawnCard takes its place
    if (state.currentPlayer === "human") {
      let found = false;
      for (let i = 0; i < newHumanSlots.length; i++) {
        for (let j = 0; j < newHumanSlots[i]!.length; j++) {
          if (newHumanSlots[i]![j]!.id === action.cardId) {
            cardToDiscard = newHumanSlots[i]![j]!;
            newHumanSlots[i]![j] = state.drawnCard;
            found = true;
            break;
          }
        }
        if (found) break;
      }

      if (!found) {
        // Check if it's the drawnCard itself
        if (state.drawnCard.id === action.cardId) {
          cardToDiscard = state.drawnCard;
          newHumanSlots = state.humanSlots.map((s) => [...s]) as [
            Card[],
            Card[],
            Card[],
            Card[]
          ];
        } else {
          return { ok: false, error: "CARD_NOT_FOUND" };
        }
      }
    } else {
      // AI
      const cardIndex = state.aiHand.findIndex((c) => c.id === action.cardId);
      if (cardIndex === -1) {
        // Check if it's the drawnCard itself
        if (state.drawnCard.id === action.cardId) {
          cardToDiscard = state.drawnCard;
          newAiHand = [...state.aiHand];
        } else {
          return { ok: false, error: "CARD_NOT_FOUND" };
        }
      } else {
        cardToDiscard = state.aiHand[cardIndex]!;
        newAiHand = [
          ...state.aiHand.slice(0, cardIndex),
          state.drawnCard,
          ...state.aiHand.slice(cardIndex + 1),
        ];
      }
    }
  }

  const newDiscardPile = [...state.discardPile, cardToDiscard];

  let newHumanDiscardedHistory = state.humanDiscardedHistory;
  let newAiDiscardedHistory = state.aiDiscardedHistory;
  let newTellLog = state.aiState.tellLog;

  if (state.currentPlayer === "human") {
    newHumanDiscardedHistory = [...newHumanDiscardedHistory, cardToDiscard];
  } else {
    newAiDiscardedHistory = [...newAiDiscardedHistory, cardToDiscard];
    if (action.reason) {
      const tellEvent: TellEvent = {
        turn: state.turnCount,
        type: "DISCARD",
        cardId: cardToDiscard.id,
        reason: action.reason,
        reasonVisible: false,
      };
      newTellLog = [...newTellLog, tellEvent];
    }
  }

  const nextPlayer: Player = state.currentPlayer === "human" ? "ai" : "human";
  const newTurnCount =
    state.currentPlayer === "ai" ? state.turnCount + 1 : state.turnCount;

  return {
    ok: true,
    state: {
      ...state,
      humanSlots: newHumanSlots,
      aiHand: newAiHand,
      discardPile: newDiscardPile,
      drawnCard: null,
      phase: "DRAW",
      currentPlayer: nextPlayer,
      turnCount: newTurnCount,
      humanDiscardedHistory: newHumanDiscardedHistory,
      aiDiscardedHistory: newAiDiscardedHistory,
      aiState: {
        ...state.aiState,
        tellLog: newTellLog,
      },
    },
  };
}

function handleDeclare(
  state: GameState,
  action: { type: "DECLARE"; cardId?: string; reason?: string }
): ActionResult {
  if (state.phase !== "DISCARD") {
    return { ok: false, error: "WRONG_PHASE" };
  }

  if (!state.drawnCard) {
    return { ok: false, error: "NO_DRAWN_CARD" };
  }

  const declarer = state.currentPlayer;

  // Compute finishing hand: (hand + drawnCard) - finishing card
  let finishingHand: Card[];
  let finishingCardId: string;

  if (action.cardId) {
    finishingCardId = action.cardId;
    if (declarer === "human") {
      const handCards = state.humanSlots.flat();
      const allCards = [...handCards, state.drawnCard];
      const finishingCard = allCards.find((c) => c.id === action.cardId);
      if (!finishingCard) {
        return { ok: false, error: "CARD_NOT_FOUND" };
      }
      // Apply DISCARD replacement rule: if finishing card is from hand, drawnCard takes its place
      const isInHand = handCards.some((c) => c.id === action.cardId);
      if (isInHand) {
        // Replace the card in hand with drawnCard, then remove drawnCard from finishing hand
        const newSlots = state.humanSlots.map((slot) =>
          slot.map((c) => (c.id === action.cardId ? state.drawnCard! : c))
        ) as [Card[], Card[], Card[], Card[]];
        finishingHand = newSlots.flat();
      } else {
        // Finishing card is drawnCard itself
        finishingHand = handCards;
      }
    } else {
      // AI
      const allCards = [...state.aiHand, state.drawnCard];
      const finishingCard = allCards.find((c) => c.id === action.cardId);
      if (!finishingCard) {
        return { ok: false, error: "CARD_NOT_FOUND" };
      }
      const isInHand = state.aiHand.some((c) => c.id === action.cardId);
      if (isInHand) {
        // Replace card in hand with drawnCard, then finishing hand is the hand
        finishingHand = state.aiHand.map((c) =>
          c.id === action.cardId ? state.drawnCard! : c
        );
      } else {
        finishingHand = state.aiHand.slice();
      }
    }
  } else {
    // No cardId: discard drawnCard
    finishingCardId = state.drawnCard.id;
    if (declarer === "human") {
      finishingHand = state.humanSlots.flat();
    } else {
      finishingHand = state.aiHand.slice();
    }
  }

  // Evaluate declaration
  let declarationResult;
  if (declarer === "human") {
    // Human: evaluate slots as arranged after replacement
    if (action.cardId) {
      const handCards = state.humanSlots.flat();
      const isInHand = handCards.some((c) => c.id === action.cardId);
      if (isInHand) {
        const newSlots: [Card[], Card[], Card[], Card[]] = [
          state.humanSlots[0]!.map((c) => (c.id === action.cardId ? state.drawnCard! : c)),
          state.humanSlots[1]!.map((c) => (c.id === action.cardId ? state.drawnCard! : c)),
          state.humanSlots[2]!.map((c) => (c.id === action.cardId ? state.drawnCard! : c)),
          state.humanSlots[3]!.map((c) => (c.id === action.cardId ? state.drawnCard! : c)),
        ];
        declarationResult = evaluateDeclaration(newSlots, state.wildRank);
      } else {
        declarationResult = evaluateDeclaration(
          [state.humanSlots[0]!, state.humanSlots[1]!, state.humanSlots[2]!, state.humanSlots[3]!],
          state.wildRank
        );
      }
    } else {
      declarationResult = evaluateDeclaration(
        [state.humanSlots[0]!, state.humanSlots[1]!, state.humanSlots[2]!, state.humanSlots[3]!],
        state.wildRank
      );
    }
  } else {
    // AI: evaluate arrangeHand(finishing hand).slots
    const arranged = arrangeHand(finishingHand, state.wildRank);
    declarationResult = evaluateDeclaration(arranged.slots, state.wildRank);
  }

  // Score the round
  const opponentHand =
    declarer === "human" ? state.aiHand.slice() : state.humanSlots.flat();
  const result = scoreRound(
    declarer,
    finishingHand,
    opponentHand,
    state.wildRank,
    declarationResult
  );

  // Find the finishing card object
  let finishingCard: Card;
  if (declarer === "human") {
    const allCards = [...state.humanSlots.flat(), state.drawnCard];
    finishingCard = allCards.find((c) => c.id === finishingCardId)!;
  } else {
    const allCards = [...state.aiHand, state.drawnCard];
    finishingCard = allCards.find((c) => c.id === finishingCardId)!;
  }

  let newHumanDiscardedHistory = state.humanDiscardedHistory;
  let newAiDiscardedHistory = state.aiDiscardedHistory;
  let newTellLog = state.aiState.tellLog;

  if (declarer === "human") {
    newHumanDiscardedHistory = [...newHumanDiscardedHistory, finishingCard];
  } else {
    newAiDiscardedHistory = [...newAiDiscardedHistory, finishingCard];
    if (action.reason) {
      const tellEvent: TellEvent = {
        turn: state.turnCount,
        type: "DECLARE",
        cardId: finishingCardId,
        reason: action.reason,
        reasonVisible: false,
      };
      newTellLog = [...newTellLog, tellEvent];
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      result,
      humanDiscardedHistory: newHumanDiscardedHistory,
      aiDiscardedHistory: newAiDiscardedHistory,
      aiState: {
        ...state.aiState,
        tellLog: newTellLog,
      },
    },
  };
}

function handleAutoArrange(state: GameState): ActionResult {
  // Cannot arrange after game is over (checked in reduce, but defensive)
  if (state.result !== null) {
    return { ok: false, error: "GAME_OVER" };
  }

  // Flatten humanSlots into an array
  const flat = state.humanSlots.flat();

  // Call arrangeHand with the 13 cards
  const arranged = arrangeHand(flat, state.wildRank);

  // Return new state with rearranged slots, drawnCard unchanged
  return {
    ok: true,
    state: {
      ...state,
      humanSlots: arranged.slots,
    },
  };
}
