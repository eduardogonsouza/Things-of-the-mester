import { useMemo, useState } from "react";
import { SearchBox } from "@/components/SearchBox";
import { EmptyState } from "@/components/states";
import { skills } from "@/helpers/bestiary/ordemParanormal";
import {
  PowerText,
  resolvePowerText,
} from "@/components/character-sheet/PowerText";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import {
  choiceSlots,
  selectOrigin,
  type WizardDraft,
} from "@/helpers/character/draft";
import { SkillChoices } from "@/pages/character-wizard/components/SkillChoices";
import type { OriginDef } from "@/helpers/ordem/types";
import { LuChevronDown } from "react-icons/lu";

function originPower(origin: OriginDef, catalog: OrdemCatalog) {
  for (const grant of origin.grants) {
    if (grant.kind === "power") return catalog.findPower(grant.powerId);
  }
  return null;
}

function grantSummary(origin: OriginDef): string {
  const parts: string[] = [];

  for (const grant of origin.grants) {
    if (grant.kind === "skill-trained") {
      const skill = skills.find((entry) => entry.key === grant.skill);
      if (skill) parts.push(skill.label);
      continue;
    }
    if (grant.kind === "skill-choice") {
      parts.push(
        `${grant.count} ${grant.count === 1 ? "perícia" : "perícias"} à escolha`,
      );
    }
  }

  return parts.length > 0 ? parts.join(" · ") : "Sem perícias";
}

function OriginDetails({
  origin,
  catalog,
}: {
  origin: OriginDef;
  catalog: OrdemCatalog;
}) {
  const power = originPower(origin, catalog);
  const description = origin.description.trim();
  const resolved = power ? resolvePowerText(power, catalog) : null;
  const hasPowerText = Boolean(
    resolved && (resolved.description || resolved.rules.length > 0),
  );

  return (
    <div className="flex flex-col gap-3 border-t border-line-soft px-3 py-3">
      {description ? (
        <p className="text-sm text-ink-300">{description}</p>
      ) : null}

      {power ? (
        <div className="flex flex-col gap-1.5 rounded-md bg-ink-950 px-3 py-2.5">
          <span className="eyebrow text-ink-400">Poder · {power.name}</span>
          <PowerText power={power} catalog={catalog} />
        </div>
      ) : null}

      {description && hasPowerText ? null : (
        <p className="text-xs text-ink-400">
          O texto de apresentação desta origem não veio na extração dos livros.
          As perícias e o poder acima valem normalmente.
        </p>
      )}
    </div>
  );
}

export function StepOrigin({
  draft,
  catalog,
  onChange,
}: {
  draft: WizardDraft;
  catalog: OrdemCatalog;
  onChange: (draft: WizardDraft) => void;
}) {
  const origins = catalog.origins;
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      normalized
        ? origins.filter((origin) =>
            origin.name.toLowerCase().includes(normalized),
          )
        : origins,
    [normalized, origins],
  );

  const slots = choiceSlots(draft, catalog).filter((slot) =>
    slot.key.startsWith("origem-"),
  );

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p className="text-sm leading-relaxed text-ink-200">
        O que o seu personagem fazia antes de se envolver com o paranormal? A
        origem representa como a vida pregressa influencia a carreira de
        investigador. Ao escolher uma origem, você recebe duas perícias
        treinadas e um poder da origem.
      </p>

      {origins.length === 0 ? (
        <EmptyState
          title="Nenhuma origem cadastrada"
          description="O catálogo de origens ainda não foi preenchido. Este passo é opcional: siga em frente e escolha a origem na ficha quando o catálogo chegar."
        />
      ) : (
        <>
          <SearchBox
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar origem…"
            label="Buscar origem"
            className="max-w p-3"
          />

          <ul className="flex list-none flex-col gap-1.5 p-0">
            {filtered.map((origin) => {
              const open = expanded === origin.id;
              const selected = draft.originId === origin.id;

              return (
                <li
                  key={origin.id}
                  className={`rounded-lg border bg-ink-900 transition-colors ${
                    selected
                      ? "border-line-strong bg-ink-850"
                      : "border-line-soft"
                  }`}
                >
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setExpanded(open ? null : origin.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <LuChevronDown
                        size={14}
                        className="shrink-0 text-ink-400 transition-transform"
                        style={{ transform: open ? "none" : "rotate(-90deg)" }}
                      />
                      <span className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2.5">
                        <span className="text-sm font-semibold text-paper">
                          {origin.name}
                        </span>
                        <span className="truncate text-micro text-ink-400">
                          {grantSummary(origin)}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          selectOrigin(draft, selected ? null : origin.id),
                        )
                      }
                      className={`shrink-0 rounded-sm border px-2.5 py-1 text-xs transition-colors ${
                        selected
                          ? "border-line-strong bg-ink-800 text-paper"
                          : "border-line-soft text-ink-300 hover:border-line hover:text-paper"
                      }`}
                    >
                      {selected ? "Escolhida" : "Escolher"}
                    </button>
                  </div>

                  {open ? (
                    <OriginDetails origin={origin} catalog={catalog} />
                  ) : null}
                </li>
              );
            })}
          </ul>

          {filtered.length === 0 ? (
            <p className="text-sm text-ink-400">
              Nenhuma origem corresponde à busca.
            </p>
          ) : null}

          <SkillChoices draft={draft} slots={slots} onChange={onChange} />
        </>
      )}
    </div>
  );
}
