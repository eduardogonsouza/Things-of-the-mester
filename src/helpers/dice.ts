export type DieType = "d4" | "d6" | "d8" | "d10" | "d12" | "d20" | "d100";

export const DIE_SIDES: Record<DieType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
  d100: 100,
};

export const DICE_TYPES: DieType[] = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"];

export interface RollResult {
  id: string;
  die: DieType;
  sides: number;
  count: number;
  modifier: number;
  rolls: number[];
  total: number;
  timestamp: string;
  label?: string;
}

export type RollMode = "keep-highest" | "sum";

const MAX_DICE = 20;

function dieTypeForSides(sides: number): DieType {
  const match = DICE_TYPES.find((die) => DIE_SIDES[die] === sides);
  return match ?? "d20";
}

function timestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function rollDice({
  sides,
  count = 1,
  modifier = 0,
  mode = "keep-highest",
  label,
}: {
  sides: number;
  count?: number;
  modifier?: number;
  mode?: RollMode;
  label?: string;
}): RollResult {
  const dice = Math.max(1, Math.min(MAX_DICE, Math.round(count)));
  const faces = Math.max(2, Math.round(sides));
  const rolls = Array.from(
    { length: dice },
    () => Math.floor(Math.random() * faces) + 1,
  );
  const base =
    mode === "sum"
      ? rolls.reduce((sum, value) => sum + value, 0)
      : Math.max(...rolls);

  return {
    id: `roll-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    die: dieTypeForSides(faces),
    sides: faces,
    count: dice,
    modifier,
    rolls,
    total: base + modifier,
    timestamp: timestamp(),
    ...(label ? { label } : {}),
  };
}

export interface DiceExpression {
  count: number;
  sides: number;
  modifier: number;
}

const EXPRESSION = /(\d{0,2})\s*d\s*(\d{1,3})\s*(?:([+-])\s*(\d{1,3}))?/i;

export function parseDiceExpression(text: string): DiceExpression | null {
  const match = EXPRESSION.exec(text);
  if (!match) return null;

  const sides = Number(match[2]);
  if (!Number.isFinite(sides) || sides < 2 || sides > 100) return null;

  const count = match[1] ? Number(match[1]) : 1;
  if (!Number.isFinite(count) || count < 1 || count > MAX_DICE) return null;

  const modifier = match[4] ? Number(match[4]) * (match[3] === "-" ? -1 : 1) : 0;
  return { count, sides, modifier: Number.isFinite(modifier) ? modifier : 0 };
}

export function formatExpression({ count, sides, modifier }: DiceExpression): string {
  const base = `${count}d${sides}`;
  if (modifier === 0) return base;
  return `${base}${modifier > 0 ? "+" : "−"}${Math.abs(modifier)}`;
}

export function formatModifier(value: number): string {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value)}`;
}
