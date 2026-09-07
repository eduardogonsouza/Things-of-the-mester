import { parseDiceExpression, type DiceExpression } from "../../editor/dice";

export interface CreatureAttack {
  id: string;
  name: string;
  bonus: number;
  damage: string;
  notes: string;
}

export const MAX_ATTACKS = 20;

function readText(value: unknown, fallback: string): string {
  return typeof value === "string" ? value.slice(0, 120) : fallback;
}

function readBonus(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(-99, Math.min(99, Math.round(parsed)));
}

export function readAttacks(data: Record<string, unknown>): CreatureAttack[] {
  const raw = data.attacks;
  if (!Array.isArray(raw)) return [];

  return raw.slice(0, MAX_ATTACKS).flatMap((entry, index) => {
    if (typeof entry !== "object" || entry === null) return [];
    const record = entry as Record<string, unknown>;
    const name = readText(record.name, "").trim();
    const damage = readText(record.damage, "").trim();
    const bonus = readBonus(record.bonus);
    if (!name && !damage && bonus === 0) return [];
    return [
      {
        id: readText(record.id, `atk-${index + 1}`),
        name: name || `Ataque ${index + 1}`,
        bonus,
        damage,
        notes: readText(record.notes, "").trim(),
      },
    ];
  });
}

export function writeAttacks(
  data: Record<string, unknown>,
  attacks: CreatureAttack[],
): Record<string, unknown> {
  return { ...data, attacks: attacks.slice(0, MAX_ATTACKS) };
}

export function newAttack(): CreatureAttack {
  return {
    id: `atk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    bonus: 0,
    damage: "",
    notes: "",
  };
}

const SENTENCE_SPLIT = /\n+|(?<=[.;])\s+(?=[A-ZÀ-Ú])/;
const BONUS = /([+-])\s*(\d{1,2})(?!\s*d)/i;

export function parseActionsText(text: string): CreatureAttack[] {
  if (!text.trim()) return [];

  return text
    .split(SENTENCE_SPLIT)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .slice(0, MAX_ATTACKS)
    .flatMap((chunk, index) => {
      const damage = parseDiceExpression(chunk);
      const bonusMatch = BONUS.exec(chunk);
      if (!damage && !bonusMatch) return [];

      const cutAt = Math.min(
        bonusMatch ? chunk.indexOf(bonusMatch[0]) : chunk.length,
        damage ? damageIndex(chunk) : chunk.length,
      );
      const name = chunk
        .slice(0, cutAt)
        .replace(/[.:,;–—-]+\s*$/, "")
        .trim();

      return [
        {
          id: `parsed-${index}`,
          name: name || `Ação ${index + 1}`,
          bonus: bonusMatch
            ? Number(bonusMatch[2]) * (bonusMatch[1] === "-" ? -1 : 1)
            : 0,
          damage: damage ? formatDamage(damage) : "",
          notes: chunk,
        },
      ];
    });
}

function damageIndex(chunk: string): number {
  const match = /\d{0,2}\s*d\s*\d{1,3}/i.exec(chunk);
  if (!match) return chunk.length;
  const openParen = chunk.lastIndexOf("(", match.index);
  return openParen >= 0 ? openParen : match.index;
}

function formatDamage({ count, sides, modifier }: DiceExpression): string {
  const base = `${count}d${sides}`;
  if (modifier === 0) return base;
  return `${base}${modifier > 0 ? "+" : "-"}${Math.abs(modifier)}`;
}

export function resolveAttacks(
  data: Record<string, unknown>,
  actionsText: string,
): { attacks: CreatureAttack[]; source: "structured" | "parsed" | "none" } {
  const structured = readAttacks(data);
  if (structured.length > 0) return { attacks: structured, source: "structured" };

  const parsed = parseActionsText(actionsText);
  if (parsed.length > 0) return { attacks: parsed, source: "parsed" };

  return { attacks: [], source: "none" };
}
