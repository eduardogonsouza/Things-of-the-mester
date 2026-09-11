import type { CreatureAttack } from "@/helpers/bestiary/attacks";
import type { ResourceMode } from "@/helpers/bestiary/resources";

export const CHARACTER_DATA_VERSION = 1;

export type AttributeKey = "agi" | "for" | "int" | "pre" | "vig";

export interface ContentRef {
  id: string;
  label: string;
}

export type InventorySource =
  | { kind: "catalog"; id: string }
  | { kind: "campaign"; id: string }
  | { kind: "free" };

export interface InventoryItem {
  uid: string;
  source: InventorySource;
  name: string;
  slots: number;
  quantity: number;
  category: string;
  notes: string;
  equipped: boolean;
}

export interface CharacterIdentity {
  player: string;
  appearance: string;
  personality: string;
  background: string;
  objective: string;
}

export interface CharacterSkill {
  trained: number;
  other: number;
}

export interface CharacterVitals {
  pv: number;
  pe: number;
  san: number;
  pd: number;
}

export interface CharacterData {
  v: number;
  identity: CharacterIdentity;
  attributes: Record<AttributeKey, number>;
  origin: ContentRef | null;
  klass: ContentRef | null;
  trail: ContentRef | null;
  progression: { nex: number };
  skills: Record<string, CharacterSkill>;
  vitals: CharacterVitals;
  resource: ResourceMode;
  powers: ContentRef[];
  rituals: ContentRef[];
  inventory: { credit: number; prestige: number; items: InventoryItem[] };
  attacks: CreatureAttack[];
  unknownRefs: string[];
}
