export interface WizardStep {
  id: string;
  label: string;
}

export function WizardRail({
  steps,
  current,
  onSelect,
}: {
  steps: WizardStep[];
  current: number;
  onSelect: (index: number) => void;
}) {
  const active = steps[current];

  return (
    <nav aria-label="Etapas da criação">
      <ol className="hidden flex-wrap items-center justify-center gap-3 sm:flex lg:gap-5">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-center gap-3 lg:gap-5">
            {index > 0 ? (
              <span aria-hidden="true" className="h-px w-6 bg-line lg:w-12" />
            ) : null}
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === current ? "step" : undefined}
              className={`font-cond text-sm font-bold tracking-[0.14em] uppercase transition-colors ${
                index === current
                  ? "text-tally-400"
                  : index < current
                    ? "text-paper hover:text-tally-400"
                    : "text-ink-400 hover:text-ink-200"
              }`}
            >
              {step.label}
            </button>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2 sm:hidden">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-cond text-sm font-bold tracking-[0.14em] text-tally-400 uppercase">
            {active ? active.label : ""}
          </span>
          <span className="numeral shrink-0 text-micro text-ink-400">
            {current + 1}/{steps.length}
          </span>
        </div>
        <ol className="flex items-center gap-1.5">
          {steps.map((step, index) => (
            <li key={step.id} className="flex-1">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-label={step.label}
                aria-current={index === current ? "step" : undefined}
                className={`h-1 w-full rounded-sm transition-colors ${
                  index === current
                    ? "bg-tally-500"
                    : index < current
                      ? "bg-ink-400"
                      : "bg-ink-750"
                }`}
              />
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
