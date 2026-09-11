import type { AttributeKey } from "@/types/character";

export type Grant =
  | { kind: "skill-trained"; skill: string }
  | { kind: "skill-choice"; from: string[]; count: number }
  | { kind: "power"; powerId: string }
  | { kind: "item"; itemId: string };

export interface VitalFormula {
  base: number;
  perNex: number;
  attribute: AttributeKey | null;
  attributeInGain: boolean;
}

export interface OriginDef {
  id: string;
  name: string;
  description: string;
  source: string;
  grants: Grant[];
}

export interface ClassSkillRule {
  trained: string[];
  choices: Array<{ from: string[]; count: number }>;
  freeBase: number;
  freeUsesIntellect: boolean;
}

export interface ClassAbility {
  name: string;
  description: string;
  rules: string[];
}

export type ClassProgression = "nex" | "stage" | "none";

export interface ClassDef {
  id: string;
  name: string;
  tagline: string;
  paragraphs: string[];
  progression: ClassProgression;
  pv: VitalFormula;
  pe: VitalFormula;
  san: VitalFormula;
  pd: VitalFormula | null;
  skills: ClassSkillRule;
  proficiencies: string[];
  abilities: ClassAbility[];
}

export interface TrailAbility {
  nex: number;
  name: string;
  description: string;
  rules: string[];
}

export interface TrailDef {
  id: string;
  name: string;
  classId: string | null;
  description: string;
  abilities: TrailAbility[];
}

export interface PowerDef {
  id: string;
  name: string;
  classId: string | null;
  kind: string;
  description: string;
  rules: string[];
  prerequisites: string;
  repeatable: boolean;
  referencePowerId: string | null;
}

export interface RitualDef {
  id: string;
  name: string;
  circle: number;
  element: string;
  execution: string;
  range: string;
  target: string;
  duration: string;
  description: string;
}

export interface ItemDef {
  id: string;
  name: string;
  category: string;
  slots: number;
  description: string;
}

export interface NexRow {
  nex: number;
  level: number;
  effortLimit: number;
}

export interface PatenteDef {
  id: string;
  name: string;
  order: number;
  minPrestige: number;
  creditLimit: string;
  itemLimits: Record<string, number>;
}
