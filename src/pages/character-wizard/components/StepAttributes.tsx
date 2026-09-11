import { attributes } from "@/helpers/bestiary/ordemParanormal";
import {
  ATTRIBUTE_INITIAL_CAP,
  ATTRIBUTE_POINTS,
  attributePointsLeft,
  canLowerAttribute,
  canRaiseAttribute,
} from "@/helpers/ordem/rules";
import { setAttribute, type WizardDraft } from "@/helpers/character/draft";
import type { AttributeKey } from "@/types/character";
import { LuMinus, LuPlus } from "react-icons/lu";

const STEPPER =
  "grid size-8 shrink-0 place-items-center rounded-md border border-line bg-ink-850 text-ink-200 transition-colors hover:border-line-strong hover:text-paper disabled:pointer-events-none disabled:opacity-25";

export function StepAttributes({
  draft,
  onChange,
}: {
  draft: WizardDraft;
  onChange: (draft: WizardDraft) => void;
}) {
  const left = attributePointsLeft(draft.attributes);

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
      <div className="flex flex-col gap-3 lg:max-w-[42ch]">
        <p className="text-sm leading-relaxed text-ink-200">
          Todos os atributos começam em 1 e você recebe {ATTRIBUTE_POINTS} pontos para
          distribuir entre eles. Você também pode reduzir um atributo para 0 para receber
          1 ponto adicional. O valor máximo inicial é {ATTRIBUTE_INITIAL_CAP}.
        </p>
        <p
          role="status"
          className={`text-sm ${left === 0 ? "text-ink-400" : "text-paper"}`}
        >
          {left === 0 ? (
            "Todos os pontos distribuídos."
          ) : (
            <>
              <span className="numeral">{left}</span>
              {left === 1 ? " ponto restante" : " pontos restantes"}
            </>
          )}
        </p>
      </div>

      <ul className="grid flex-1 list-none grid-cols-3 gap-2.5 p-0 lg:grid-cols-5">
        {attributes.map((attribute) => {
          const key = attribute.key as AttributeKey;
          const value = draft.attributes[key];

          return (
            <li
              key={key}
              className="flex flex-col items-center gap-2 rounded-lg border border-line-soft bg-ink-900 px-2 py-3"
            >
              <span
                className="eyebrow text-center text-ink-400"
                title={attribute.label}
              >
                {attribute.short}
              </span>

              <div className="flex w-full items-center justify-between gap-1">
                <button
                  type="button"
                  aria-label={`Diminuir ${attribute.label}`}
                  disabled={!canLowerAttribute(draft.attributes, key)}
                  onClick={() => onChange(setAttribute(draft, key, value - 1))}
                  className={STEPPER}
                >
                  <LuMinus size={14} />
                </button>

                <span className="numeral text-2xl leading-none text-paper">{value}</span>

                <button
                  type="button"
                  aria-label={`Aumentar ${attribute.label}`}
                  disabled={!canRaiseAttribute(draft.attributes, key)}
                  onClick={() => onChange(setAttribute(draft, key, value + 1))}
                  className={STEPPER}
                >
                  <LuPlus size={14} />
                </button>
              </div>

              <span className="hidden text-center text-micro text-ink-500 lg:block">
                {attribute.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
