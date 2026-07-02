// Pure, framework-free Snake & Ladders logic for PlayMatch's in-game dice
// race. Board is a linear 1-100 track (no visual grid math needed - the UI
// can render it however it likes, e.g. a scrollable path of tiles).
//
// Kept dependency-free and side-effect-free so it's trivially unit-testable
// and so the same module can run identically on both players' devices -
// only the *authoritative* result (whoever rolls) gets written back to
// `game_participants.position_on_board` in Supabase.

export const BOARD_SIZE = 100;

/** A ladder moves you UP from `from` to `to`. A snake moves you DOWN. */
export interface BoardConnection {
  from: number;
  to: number;
}

// Small, fixed board map (6 connections) as specified. Kept hardcoded/client
// side rather than data-driven - this is a cosmetic MVP game, not a puzzle
// that needs server-side board generation.
export const LADDERS: BoardConnection[] = [
  { from: 4, to: 25 },
  { from: 13, to: 46 },
  { from: 33, to: 49 },
];

export const SNAKES: BoardConnection[] = [
  { from: 56, to: 18 },
  { from: 64, to: 42 },
  { from: 87, to: 59 },
];

/** Tiles that trigger a canned "connection prompt" card when landed on exactly. */
export const PROMPT_TILES = [20, 50, 80] as const;
export type PromptTile = (typeof PROMPT_TILES)[number];

export interface PromptDefinition {
  key: string;
  question: string;
  options: string[];
}

export const PROMPTS_BY_TILE: Record<PromptTile, PromptDefinition> = {
  20: {
    key: "ideal_first_date",
    question: "Pick your ideal first date",
    options: ["Coffee & a walk", "Fancy dinner", "Arcade / bowling night", "Outdoor adventure"],
  },
  50: {
    key: "guess_cuisine",
    question: "Guess their favourite cuisine",
    options: ["Italian", "Indian", "Japanese", "Mexican"],
  },
  80: {
    key: "conversation_topic",
    question: "Choose a conversation topic",
    options: ["Travel stories", "Favourite movies", "Career goals", "Weekend hobbies"],
  },
};

export function isPromptTile(tile: number): tile is PromptTile {
  return (PROMPT_TILES as readonly number[]).includes(tile);
}

/** Lookup by `prompt_key` (as stored in `game_prompt_responses.prompt_key`) rather than tile number. */
export const PROMPT_DEFINITIONS_BY_KEY: Record<string, PromptDefinition> = Object.fromEntries(
  Object.values(PROMPTS_BY_TILE).map((def) => [def.key, def])
);

/** Rolls a standard 6-sided die. Exposed as its own function so tests can stub it. */
export function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export interface MoveResult {
  /** Position immediately after adding the dice roll, before snakes/ladders. */
  rawPosition: number;
  /** Final resting position after applying any snake/ladder at rawPosition. */
  finalPosition: number;
  /** Set if a ladder was climbed. */
  ladderTaken: BoardConnection | null;
  /** Set if a snake was hit. */
  snakeHit: BoardConnection | null;
  /** True if finalPosition === BOARD_SIZE (100), i.e. this move wins the game. */
  isWinningMove: boolean;
  /** Set if a roll would overshoot 100 - per house rule below, the move is void (stay in place). */
  overshot: boolean;
}

/**
 * Applies a dice roll to a starting board position.
 * House rule: you must land EXACTLY on 100 to win; a roll that would take you
 * past 100 is void and the piece stays put (classic Snakes & Ladders rule,
 * keeps the game length predictable for an MVP demo).
 */
export function applyMove(currentPosition: number, diceValue: number): MoveResult {
  const rawPosition = currentPosition + diceValue;

  if (rawPosition > BOARD_SIZE) {
    return {
      rawPosition,
      finalPosition: currentPosition,
      ladderTaken: null,
      snakeHit: null,
      isWinningMove: false,
      overshot: true,
    };
  }

  const ladder = LADDERS.find((l) => l.from === rawPosition) ?? null;
  const snake = SNAKES.find((s) => s.from === rawPosition) ?? null;

  let finalPosition = rawPosition;
  if (ladder) finalPosition = ladder.to;
  else if (snake) finalPosition = snake.to;

  return {
    rawPosition,
    finalPosition,
    ladderTaken: ladder,
    snakeHit: snake,
    isWinningMove: finalPosition === BOARD_SIZE,
    overshot: false,
  };
}

/** Returns the prompt definition to show, if `position` is an exact-landing prompt tile. */
export function getPromptForPosition(position: number): PromptDefinition | null {
  return isPromptTile(position) ? PROMPTS_BY_TILE[position] : null;
}
