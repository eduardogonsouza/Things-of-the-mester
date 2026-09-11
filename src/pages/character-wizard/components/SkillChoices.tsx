import { toggleChoice, type ChoiceSlot, type WizardDraft } from "@/helpers/character/draft";

export function SkillChoices({
  draft,
  slots,
  onChange,
}: {
  draft: WizardDraft;
  slots: ChoiceSlot[];
  onChange: (draft: WizardDraft) => void;
}) {
  if (slots.length === 0) return null;

  return (
    <div className="flex flex-col gap-5">
      {slots.map((slot) => {
        const chosen = draft.choices[slot.key] ?? [];
        const remaining = slot.count - chosen.length;

        return (
          <fieldset key={slot.key} className="flex flex-col gap-2.5 border-0 p-0">
            <legend className="flex flex-wrap items-center gap-2">
              <span className="eyebrow text-ink-300">{slot.label}</span>
              <span
                className={`numeral text-micro ${remaining === 0 ? "text-ink-500" : "text-paper"}`}
              >
                {remaining === 0 ? "completo" : `faltam ${remaining}`}
              </span>
            </legend>

            <div className="flex flex-wrap gap-1.5">
              {slot.options.map((skill) => {
                const selected = chosen.includes(skill.key);
                return (
                  <button
                    key={skill.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange(toggleChoice(draft, slot, skill.key))}
                    className={`rounded-sm border px-2.5 py-1 text-xs transition-colors ${
                      selected
                        ? "border-line-strong bg-ink-850 text-paper"
                        : "border-line-soft bg-ink-900 text-ink-300 hover:border-line hover:text-paper"
                    }`}
                  >
                    {skill.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
