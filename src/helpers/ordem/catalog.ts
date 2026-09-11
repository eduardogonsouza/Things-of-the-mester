import type { CatalogEntry } from "@/api/catalog";
import type {
  ClassDef,
  NexRow,
  OriginDef,
  PatenteDef,
  PowerDef,
  TrailDef,
} from "@/helpers/ordem/types";

export interface OrdemCatalog {
  origins: OriginDef[];
  classes: ClassDef[];
  powers: PowerDef[];
  trails: TrailDef[];
  patentes: PatenteDef[];
  nexLevels: NexRow[];
  powerIds: Set<string>;
  itemIds: Set<string>;
  findOrigin: (id: string | null | undefined) => OriginDef | null;
  findClass: (id: string | null | undefined) => ClassDef | null;
  findPower: (id: string | null | undefined) => PowerDef | null;
  findTrail: (id: string | null | undefined) => TrailDef | null;
  findPatente: (id: string | null | undefined) => PatenteDef | null;
  trailsForClass: (classId: string | null | undefined) => TrailDef[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function count(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

function toOrigin(entry: CatalogEntry): OriginDef {
  return {
    id: entry.slug,
    name: entry.name,
    description: text(entry.data.description),
    source: entry.source,
    grants: Array.isArray(entry.data.grants)
      ? (entry.data.grants as OriginDef["grants"])
      : [],
  };
}

function toClass(entry: CatalogEntry): ClassDef {
  const data = entry.data;
  const skills = asRecord(data.skills);

  return {
    id: entry.slug,
    name: entry.name,
    tagline: text(data.tagline),
    paragraphs: strings(data.paragraphs),
    progression:
      data.progression === "nex" || data.progression === "stage"
        ? data.progression
        : "none",
    pv: data.pv as ClassDef["pv"],
    pe: data.pe as ClassDef["pe"],
    san: data.san as ClassDef["san"],
    pd: (data.pd ?? null) as ClassDef["pd"],
    skills: {
      trained: strings(skills.trained),
      choices: Array.isArray(skills.choices)
        ? (skills.choices as ClassDef["skills"]["choices"])
        : [],
      freeBase: count(skills.freeBase),
      freeUsesIntellect: skills.freeUsesIntellect === true,
    },
    proficiencies: strings(data.proficiencies),
    abilities: Array.isArray(data.abilities)
      ? (data.abilities as ClassDef["abilities"])
      : [],
  };
}

function toPower(entry: CatalogEntry): PowerDef {
  return {
    id: entry.slug,
    name: entry.name,
    classId: typeof entry.data.classId === "string" ? entry.data.classId : null,
    kind: text(entry.data.kind) || "poder",
    description: text(entry.data.description),
    rules: strings(entry.data.rules),
    prerequisites: text(entry.data.prerequisites),
    repeatable: entry.data.repeatable === true,
    referencePowerId:
      typeof entry.data.referencePowerId === "string"
        ? entry.data.referencePowerId
        : null,
  };
}

function toTrail(entry: CatalogEntry): TrailDef {
  return {
    id: entry.slug,
    name: entry.name,
    classId: typeof entry.data.classId === "string" ? entry.data.classId : null,
    description: text(entry.data.description),
    abilities: Array.isArray(entry.data.abilities)
      ? (entry.data.abilities as TrailDef["abilities"])
      : [],
  };
}

function toPatente(entry: CatalogEntry): PatenteDef {
  return {
    id: entry.slug,
    name: entry.name,
    order: count(entry.data.order),
    minPrestige: count(entry.data.minPrestige),
    creditLimit: text(entry.data.creditLimit),
    itemLimits: asRecord(entry.data.itemLimits) as Record<string, number>,
  };
}

function toNexRow(entry: CatalogEntry): NexRow {
  return {
    nex: count(entry.data.nex),
    level: count(entry.data.level),
    effortLimit: count(entry.data.effortLimit),
  };
}

function index<T extends { id: string }>(entries: T[]): Map<string, T> {
  return new Map(entries.map((entry) => [entry.id, entry]));
}

export function buildOrdemCatalog(entries: CatalogEntry[]): OrdemCatalog {
  const byKind = (kind: string) => entries.filter((entry) => entry.kind === kind);

  const origins = byKind("origin").map(toOrigin);
  const classes = byKind("class").map(toClass);
  const powers = byKind("power").map(toPower);
  const trails = byKind("trail").map(toTrail);
  const patentes = byKind("patente")
    .map(toPatente)
    .sort((a, b) => a.order - b.order);
  const nexLevels = byKind("nex")
    .map(toNexRow)
    .sort((a, b) => a.nex - b.nex);

  const originIndex = index(origins);
  const classIndex = index(classes);
  const powerIndex = index(powers);
  const trailIndex = index(trails);
  const patenteIndex = index(patentes);

  return {
    origins,
    classes,
    powers,
    trails,
    patentes,
    nexLevels,
    powerIds: new Set(powerIndex.keys()),
    itemIds: new Set<string>(),
    findOrigin: (id) => (id ? originIndex.get(id) ?? null : null),
    findClass: (id) => (id ? classIndex.get(id) ?? null : null),
    findPower: (id) => (id ? powerIndex.get(id) ?? null : null),
    findTrail: (id) => (id ? trailIndex.get(id) ?? null : null),
    findPatente: (id) => (id ? patenteIndex.get(id) ?? null : null),
    trailsForClass: (classId) =>
      classId ? trails.filter((trail) => trail.classId === classId) : [],
  };
}

export const EMPTY_CATALOG: OrdemCatalog = buildOrdemCatalog([]);
