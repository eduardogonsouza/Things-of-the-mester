import type { SkillSpec } from "@/helpers/bestiary/ordemParanormal";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import {
  applyGrants,
  choiceOptions,
  classVitals,
  freeSkillCount,
  FIRST_NEX,
  TRAINED_BONUS,
} from "@/helpers/ordem/rules";
import type { ClassDef, Grant, OriginDef } from "@/helpers/ordem/types";
import { emptyCharacterData } from "@/helpers/character/normalize";
import type {
  AttributeKey,
  CharacterData,
  CharacterIdentity,
} from "@/types/character";

export interface WizardDraft {
  name: string;
  attributes: Record<AttributeKey, number>;
  originId: string | null;
  classId: string | null;
  choices: Record<string, string[]>;
  identity: CharacterIdentity;
}

export interface ChoiceSlot {
  key: string;
  label: string;
  options: SkillSpec[];
  count: number;
}

export function emptyWizardDraft(): WizardDraft {
  const base = emptyCharacterData();
  return {
    name: "",
    attributes: base.attributes,
    originId: null,
    classId: null,
    choices: {},
    identity: base.identity,
  };
}

function originOf(draft: WizardDraft, catalog: OrdemCatalog): OriginDef | null {
  return catalog.findOrigin(draft.originId);
}

function classOf(draft: WizardDraft, catalog: OrdemCatalog): ClassDef | null {
  return catalog.findClass(draft.classId);
}

function originGrants(draft: WizardDraft, catalog: OrdemCatalog): Grant[] {
  const origin = originOf(draft, catalog);
  return origin ? origin.grants : [];
}

function knownIds(catalog: OrdemCatalog) {
  return { powerIds: catalog.powerIds, itemIds: catalog.itemIds };
}

function optionNames(options: SkillSpec[]): string {
  return options.map((skill) => skill.label).join(", ");
}

export function choiceSlots(
  draft: WizardDraft,
  catalog: OrdemCatalog,
): ChoiceSlot[] {
  const slots: ChoiceSlot[] = [];

  originGrants(draft, catalog).forEach((grant, index) => {
    if (grant.kind !== "skill-choice") return;
    const options = choiceOptions(grant.from);
    if (options.length === 0 || grant.count <= 0) return;
    slots.push({
      key: `origem-${index}`,
      label:
        options.length <= 4
          ? `Origem: escolha ${grant.count} entre ${optionNames(options)}`
          : `Origem: escolha ${grant.count} ${grant.count === 1 ? "perícia" : "perícias"}`,
      options,
      count: grant.count,
    });
  });

  const klass = classOf(draft, catalog);
  if (!klass) return slots;

  klass.skills.choices.forEach((choice, index) => {
    const options = choiceOptions(choice.from);
    if (options.length === 0 || choice.count <= 0) return;
    slots.push({
      key: `classe-${index}`,
      label: `Classe: escolha ${choice.count} entre ${optionNames(options)}`,
      options,
      count: choice.count,
    });
  });

  const free = freeSkillCount(klass, draft.attributes.int);
  if (free > 0) {
    slots.push({
      key: "classe-livres",
      label: `Classe: escolha ${free} ${free === 1 ? "perícia" : "perícias"}`,
      options: choiceOptions([]),
      count: free,
    });
  }

  return slots;
}

export function grantedSkills(
  draft: WizardDraft,
  catalog: OrdemCatalog,
): string[] {
  const klass = classOf(draft, catalog);
  const fromOrigin = applyGrants(originGrants(draft, catalog), knownIds(catalog)).trained;
  return klass ? [...fromOrigin, ...klass.skills.trained] : fromOrigin;
}

export function toggleChoice(
  draft: WizardDraft,
  slot: ChoiceSlot,
  skillKey: string,
): WizardDraft {
  const current = draft.choices[slot.key] ?? [];
  const next = current.includes(skillKey)
    ? current.filter((entry) => entry !== skillKey)
    : [...current, skillKey].slice(-slot.count);

  return { ...draft, choices: { ...draft.choices, [slot.key]: next } };
}

export function choicesComplete(
  draft: WizardDraft,
  catalog: OrdemCatalog,
): boolean {
  return choiceSlots(draft, catalog).every(
    (slot) => (draft.choices[slot.key] ?? []).length === slot.count,
  );
}

export function setAttribute(
  draft: WizardDraft,
  key: AttributeKey,
  value: number,
): WizardDraft {
  const next = { ...draft, attributes: { ...draft.attributes, [key]: value } };
  return key === "int" ? { ...next, choices: dropChoices(next.choices, "classe") } : next;
}

export function selectOrigin(draft: WizardDraft, originId: string | null): WizardDraft {
  return { ...draft, originId, choices: dropChoices(draft.choices, "origem") };
}

export function selectClass(draft: WizardDraft, classId: string | null): WizardDraft {
  return { ...draft, classId, choices: dropChoices(draft.choices, "classe") };
}

function dropChoices(
  choices: Record<string, string[]>,
  source: string,
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(choices).filter(([key]) => !key.startsWith(`${source}-`)),
  );
}

export function buildCharacterData(
  draft: WizardDraft,
  catalog: OrdemCatalog,
): CharacterData {
  const base = emptyCharacterData();
  const origin = originOf(draft, catalog);
  const klass = classOf(draft, catalog);

  const outcome = applyGrants(originGrants(draft, catalog), knownIds(catalog));
  const chosen = Object.values(draft.choices).flat();
  const trained = [
    ...outcome.trained,
    ...(klass ? klass.skills.trained : []),
    ...chosen,
  ];

  const characterSkills: CharacterData["skills"] = {};
  for (const key of trained) {
    characterSkills[key] = { trained: TRAINED_BONUS, other: 0 };
  }

  const vitals = klass
    ? classVitals(klass, draft.attributes, FIRST_NEX, catalog.nexLevels)
    : { pv: 0, pe: 0, san: 0, pd: null };

  return {
    ...base,
    identity: draft.identity,
    attributes: draft.attributes,
    origin: origin ? { id: origin.id, label: origin.name } : null,
    klass: klass ? { id: klass.id, label: klass.name } : null,
    progression: { nex: FIRST_NEX },
    skills: characterSkills,
    vitals: {
      pv: vitals.pv,
      pe: vitals.pe,
      san: vitals.san,
      pd: vitals.pd ?? 0,
    },
    powers: outcome.powers.map((id) => ({
      id,
      label: catalog.findPower(id)?.name ?? id,
    })),
    unknownRefs: outcome.unresolved,
  };
}

export function characterName(draft: WizardDraft): string {
  return draft.name.trim() || "Agente sem nome";
}
