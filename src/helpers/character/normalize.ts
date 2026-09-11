import { readAttacks } from "@/helpers/bestiary/attacks";
import { skills } from "@/helpers/bestiary/ordemParanormal";
import type { ResourceMode } from "@/helpers/bestiary/resources";
import {
  CHARACTER_DATA_VERSION,
  type AttributeKey,
  type CharacterData,
  type CharacterIdentity,
  type ContentRef,
  type InventoryItem,
  type InventorySource,
} from "@/types/character";

export const ATTRIBUTE_KEYS: AttributeKey[] = ["agi", "for", "int", "pre", "vig"];

export const MIN_ATTRIBUTE = 0;
export const MAX_ATTRIBUTE = 10;
export const MIN_NEX = 5;
export const MAX_NEX = 99;
export const MAX_INVENTORY_ITEMS = 200;
export const MAX_CONTENT_REFS = 100;

const IDENTITY_KEYS: Array<keyof CharacterIdentity> = [
  "player",
  "appearance",
  "personality",
  "background",
  "objective",
];

const SKILL_KEYS = new Set(skills.map((skill) => skill.key));

const migrations: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {};

export interface NormalizedCharacter {
  data: CharacterData;
  readOnly: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function readVersion(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
}

function readIdentity(value: unknown): CharacterIdentity {
  const record = asRecord(value);
  const identity = {} as CharacterIdentity;
  for (const key of IDENTITY_KEYS) {
    identity[key] = text(record[key], key === "player" ? 120 : 4000);
  }
  return identity;
}

function readAttributes(value: unknown): Record<AttributeKey, number> {
  const record = asRecord(value);
  const attributes = {} as Record<AttributeKey, number>;
  for (const key of ATTRIBUTE_KEYS) {
    attributes[key] = clamp(record[key], MIN_ATTRIBUTE, MAX_ATTRIBUTE, 1);
  }
  return attributes;
}

function readRef(value: unknown): ContentRef | null {
  const record = asRecord(value);
  const id = text(record.id, 80).trim();
  if (!id) return null;
  return { id, label: text(record.label, 160).trim() || id };
}

function readRefs(value: unknown): ContentRef[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_CONTENT_REFS)
    .map(readRef)
    .filter((ref): ref is ContentRef => ref !== null);
}

function readSkills(value: unknown): Record<string, { trained: number; other: number }> {
  const record = asRecord(value);
  const result: Record<string, { trained: number; other: number }> = {};
  for (const [key, entry] of Object.entries(record)) {
    if (!SKILL_KEYS.has(key)) continue;
    const skill = asRecord(entry);
    const trained = clamp(skill.trained, 0, 15, 0);
    const other = clamp(skill.other, -20, 40, 0);
    if (trained === 0 && other === 0) continue;
    result[key] = { trained, other };
  }
  return result;
}

function readInventorySource(value: unknown): InventorySource {
  const record = asRecord(value);
  const id = text(record.id, 80).trim();
  if (record.kind === "catalog" && id) return { kind: "catalog", id };
  if (record.kind === "campaign" && id) return { kind: "campaign", id };
  return { kind: "free" };
}

function readInventoryItems(value: unknown): InventoryItem[] {
  if (!Array.isArray(value)) return [];

  return value.slice(0, MAX_INVENTORY_ITEMS).flatMap((entry, index) => {
    const record = asRecord(entry);
    const name = text(record.name, 160).trim();
    if (!name) return [];
    return [
      {
        uid: text(record.uid, 60).trim() || `item-${index + 1}`,
        source: readInventorySource(record.source),
        name,
        slots: Math.max(0, Math.min(999, Number(record.slots) || 0)),
        quantity: clamp(record.quantity, 1, 9999, 1),
        category: text(record.category, 60).trim(),
        notes: text(record.notes, 2000),
        equipped: record.equipped === true,
      },
    ];
  });
}

function readResource(value: unknown): ResourceMode {
  return value === "pd" ? "pd" : "pe-san";
}

function defaults(): CharacterData {
  return {
    v: CHARACTER_DATA_VERSION,
    identity: readIdentity(null),
    attributes: readAttributes(null),
    origin: null,
    klass: null,
    trail: null,
    progression: { nex: MIN_NEX },
    skills: {},
    vitals: { pv: 0, pe: 0, san: 0, pd: 0 },
    resource: "pe-san",
    powers: [],
    rituals: [],
    inventory: { credit: 0, prestige: 0, items: [] },
    attacks: [],
    unknownRefs: [],
  };
}

export function emptyCharacterData(): CharacterData {
  return defaults();
}

export function normalizeCharacter(raw: unknown): NormalizedCharacter {
  const source = asRecord(raw);
  const version = readVersion(source.v);

  if (version > CHARACTER_DATA_VERSION) {
    return { data: { ...defaults(), v: version }, readOnly: true };
  }

  let migrated = source;
  for (let step = version; step < CHARACTER_DATA_VERSION; step += 1) {
    const migrate = migrations[step];
    if (migrate) migrated = asRecord(migrate(migrated));
  }

  const progression = asRecord(migrated.progression);
  const inventory = asRecord(migrated.inventory);
  const vitals = asRecord(migrated.vitals);

  return {
    data: {
      v: CHARACTER_DATA_VERSION,
      identity: readIdentity(migrated.identity),
      attributes: readAttributes(migrated.attributes),
      origin: readRef(migrated.origin),
      klass: readRef(migrated.klass),
      trail: readRef(migrated.trail),
      progression: { nex: clamp(progression.nex, MIN_NEX, MAX_NEX, MIN_NEX) },
      skills: readSkills(migrated.skills),
      vitals: {
        pv: clamp(vitals.pv, 0, 9999, 0),
        pe: clamp(vitals.pe, 0, 9999, 0),
        san: clamp(vitals.san, 0, 9999, 0),
        pd: clamp(vitals.pd, 0, 9999, 0),
      },
      resource: readResource(migrated.resource),
      powers: readRefs(migrated.powers),
      rituals: readRefs(migrated.rituals),
      inventory: {
        credit: clamp(inventory.credit, 0, 999999, 0),
        prestige: clamp(inventory.prestige, 0, 999999, 0),
        items: readInventoryItems(inventory.items),
      },
      attacks: readAttacks({ attacks: migrated.attacks }),
      unknownRefs: Array.isArray(migrated.unknownRefs)
        ? migrated.unknownRefs
            .map((entry) => text(entry, 80).trim())
            .filter((entry) => entry.length > 0)
            .slice(0, MAX_CONTENT_REFS)
        : [],
    },
    readOnly: false,
  };
}
