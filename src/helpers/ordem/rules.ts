import { skills, type SkillSpec } from "@/helpers/bestiary/ordemParanormal";
import type {
  ClassDef,
  Grant,
  NexRow,
  PatenteDef,
  VitalFormula,
} from "@/helpers/ordem/types";
import type { AttributeKey, CharacterData, ContentRef } from "@/types/character";

export const ATTRIBUTE_POINTS = 4;
export const ATTRIBUTE_START = 1;
export const ATTRIBUTE_INITIAL_CAP = 3;
export const ATTRIBUTE_DUMP_REFUND = 1;
export const TRAINED_BONUS = 5;

export const FIRST_NEX = 5;

export interface GrantOutcome {
  trained: string[];
  choices: Array<{ from: SkillSpec[]; count: number }>;
  powers: string[];
  items: string[];
  unresolved: string[];
}

export function attributePointsSpent(
  attributes: Record<AttributeKey, number>,
): number {
  return Object.values(attributes).reduce((total, value) => {
    if (value < ATTRIBUTE_START) return total - ATTRIBUTE_DUMP_REFUND;
    return total + (value - ATTRIBUTE_START);
  }, 0);
}

export function attributePointsLeft(
  attributes: Record<AttributeKey, number>,
): number {
  return ATTRIBUTE_POINTS - attributePointsSpent(attributes);
}

export function canRaiseAttribute(
  attributes: Record<AttributeKey, number>,
  key: AttributeKey,
): boolean {
  if (attributes[key] >= ATTRIBUTE_INITIAL_CAP) return false;
  return attributePointsLeft(attributes) > 0;
}

export function canLowerAttribute(
  attributes: Record<AttributeKey, number>,
  key: AttributeKey,
): boolean {
  return attributes[key] > 0;
}

export function nexStep(levels: NexRow[], nex: number): number {
  if (levels.length === 0) return 1;
  const index = levels.findIndex((entry) => entry.nex >= nex);
  return index < 0 ? levels.length : index + 1;
}

export function effortLimitForNex(levels: NexRow[], nex: number): number {
  const found = levels.find((entry) => entry.nex >= nex);
  return found ? found.effortLimit : (levels[levels.length - 1]?.effortLimit ?? 0);
}

export function patenteForPrestige(
  ranks: PatenteDef[],
  prestige: number,
): PatenteDef | null {
  const reached = ranks.filter((entry) => prestige >= entry.minPrestige);
  return reached[reached.length - 1] ?? ranks[0] ?? null;
}

export function vitalTotal(
  formula: VitalFormula,
  attributes: Record<AttributeKey, number>,
  nex: number,
  levels: NexRow[],
): number {
  const bonus = formula.attribute ? attributes[formula.attribute] : 0;
  const steps = Math.max(0, nexStep(levels, nex) - 1);
  const perStep = formula.perNex + (formula.attributeInGain ? bonus : 0);
  return formula.base + bonus + steps * perStep;
}

export interface ClassVitals {
  pv: number;
  pe: number;
  san: number;
  pd: number | null;
}

export function classVitals(
  klass: ClassDef,
  attributes: Record<AttributeKey, number>,
  nex: number,
  levels: NexRow[],
): ClassVitals {
  return {
    pv: vitalTotal(klass.pv, attributes, nex, levels),
    pe: vitalTotal(klass.pe, attributes, nex, levels),
    san: vitalTotal(klass.san, attributes, nex, levels),
    pd: klass.pd ? vitalTotal(klass.pd, attributes, nex, levels) : null,
  };
}

export function freeSkillCount(klass: ClassDef, intellect: number): number {
  const bonus = klass.skills.freeUsesIntellect ? Math.max(0, intellect) : 0;
  return Math.max(0, klass.skills.freeBase + bonus);
}

export function choiceOptions(from: string[]): SkillSpec[] {
  if (from.length === 0) return skills;
  return from
    .map((key) => skills.find((skill) => skill.key === key))
    .filter((skill): skill is SkillSpec => skill !== undefined);
}

export function applyGrants(
  grants: Grant[],
  known: { powerIds: Set<string>; itemIds: Set<string> },
): GrantOutcome {
  const outcome: GrantOutcome = {
    trained: [],
    choices: [],
    powers: [],
    items: [],
    unresolved: [],
  };

  for (const grant of grants) {
    if (grant.kind === "skill-trained") {
      if (skills.some((skill) => skill.key === grant.skill)) {
        outcome.trained.push(grant.skill);
      } else {
        outcome.unresolved.push(grant.skill);
      }
      continue;
    }

    if (grant.kind === "skill-choice") {
      const options = choiceOptions(grant.from);
      if (options.length > 0 && grant.count > 0) {
        outcome.choices.push({ from: options, count: grant.count });
      }
      continue;
    }

    if (grant.kind === "power") {
      if (known.powerIds.has(grant.powerId)) outcome.powers.push(grant.powerId);
      else outcome.unresolved.push(grant.powerId);
      continue;
    }

    if (grant.kind === "item") {
      if (known.itemIds.has(grant.itemId)) outcome.items.push(grant.itemId);
      else outcome.unresolved.push(grant.itemId);
    }
  }

  return outcome;
}

export function skillValue(
  data: CharacterData,
  skill: SkillSpec,
): { trained: number; other: number; total: number } {
  const entry = data.skills[skill.key] ?? { trained: 0, other: 0 };
  return { ...entry, total: entry.trained + entry.other };
}

export function toRef(id: string, label: string): ContentRef {
  return { id, label };
}
