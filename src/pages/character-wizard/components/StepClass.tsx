import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import { classVitals, FIRST_NEX, freeSkillCount } from "@/helpers/ordem/rules";
import { choiceSlots, selectClass, type WizardDraft } from "@/helpers/character/draft";
import { SkillChoices } from "@/pages/character-wizard/components/SkillChoices";

export function StepClass({
  draft,
  catalog,
  onChange,
}: {
  draft: WizardDraft;
  catalog: OrdemCatalog;
  onChange: (draft: WizardDraft) => void;
}) {
  const classes = catalog.classes;
  const mundano = classes.find((entry) => entry.progression === "none");
  const main = classes.filter((entry) => entry.progression === "nex");
  const slots = choiceSlots(draft, catalog).filter((slot) =>
    slot.key.startsWith("classe-"),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="max-w-[76ch] text-sm leading-relaxed text-ink-200">
          Sua classe indica o treinamento que você recebeu na Ordem para enfrentar os
          perigos do Outro Lado. Em termos de jogo, é a sua característica mais
          importante, pois define o que você faz e qual é o seu papel no grupo.
        </p>
        {mundano ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-400">
            Como alternativa, você pode não escolher uma classe e começar como uma pessoa
            comum.
            <button
              type="button"
              onClick={() =>
                onChange(
                  selectClass(draft, draft.classId === mundano.id ? null : mundano.id),
                )
              }
              className={`rounded-sm border px-2.5 py-1 text-xs transition-colors ${
                draft.classId === mundano.id
                  ? "border-line-strong bg-ink-850 text-paper"
                  : "border-line-soft text-ink-300 hover:border-line hover:text-paper"
              }`}
            >
              {mundano.name}
            </button>
          </p>
        ) : null}
      </div>

      <ul className="grid list-none grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3 p-0">
        {main.map((klass) => {
          const selected = draft.classId === klass.id;
          const vitals = classVitals(klass, draft.attributes, FIRST_NEX, catalog.nexLevels);

          return (
            <li
              key={klass.id}
              className={`flex flex-col gap-3 rounded-lg border bg-ink-900 p-5 transition-colors ${
                selected ? "border-line-strong bg-ink-850" : "border-line-soft"
              }`}
            >
              <h3 className="font-cond text-2xl leading-tight font-bold tracking-[0.02em] text-paper uppercase">
                {klass.name}
              </h3>

              <p className="text-sm font-semibold text-ink-100">{klass.tagline}</p>

              <div className="flex flex-col gap-2">
                {klass.paragraphs.map((paragraph, index) => (
                  <p key={index} className="text-sm text-ink-400">
                    {paragraph}
                  </p>
                ))}
              </div>

              <dl className="mt-auto grid grid-cols-4 gap-2 border-t border-line-soft pt-3">
                <Vital label="PV" value={vitals.pv} />
                <Vital label="PE" value={vitals.pe} />
                <Vital label="SAN" value={vitals.san} />
                <Vital
                  label="Perícias"
                  value={
                    freeSkillCount(klass, draft.attributes.int) +
                    klass.skills.trained.length +
                    klass.skills.choices.length
                  }
                />
              </dl>

              <button
                type="button"
                onClick={() => onChange(selectClass(draft, selected ? null : klass.id))}
                className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                  selected
                    ? "border-line-strong bg-ink-800 text-paper"
                    : "border-line-soft text-ink-200 hover:border-line hover:text-paper"
                }`}
              >
                {selected ? "Escolhida" : "Escolher"}
              </button>
            </li>
          );
        })}
      </ul>

      <SkillChoices draft={draft} slots={slots} onChange={onChange} />
    </div>
  );
}

function Vital({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="eyebrow text-ink-500">{label}</dt>
      <dd className="numeral text-lg text-paper">{value}</dd>
    </div>
  );
}
