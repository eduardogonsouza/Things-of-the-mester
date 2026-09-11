import type { ReactNode } from "react";
import { LuMinus, LuPlus } from "react-icons/lu";
import { AttributeStar } from "@/components/creature-sheet/AttributeStar";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { NativeSelect } from "@/components/NativeSelect";
import { Switch } from "@/components/Switch";
import { cn } from "@/helpers/cn";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import { classVitals, effortLimitForNex } from "@/helpers/ordem/rules";
import type { CharacterData } from "@/types/character";
import {
  SECTION_HEADING,
  SECTION_TITLE,
} from "@/pages/character/components/sheetClasses";
import "@/styles/sheet.css";

type Vitals = CharacterData["vitals"];
type VitalKey = keyof Vitals;
type MaxVitals = ReturnType<typeof classVitals> | null;

const VITAL_LABELS: Record<VitalKey, string> = {
  pv: "Vida",
  pe: "Esforço",
  san: "Sanidade",
  pd: "Determinação",
};

const VITAL_COLORS: Record<VitalKey, { bar: string; fill: string }> = {
  pv: { bar: "border-[#91383f] bg-[#352024]", fill: "bg-[#91383f]" },
  pe: { bar: "border-[#176b87] bg-[#172b34]", fill: "bg-[#176b87]" },
  pd: { bar: "border-[#176b87] bg-[#172b34]", fill: "bg-[#176b87]" },
  san: { bar: "border-[#695294] bg-[#282136]", fill: "bg-[#695294]" },
};

const STEP_BUTTON = "size-9.5 rounded-none text-paper";
const AMOUNT_INPUT =
  "h-7.5 w-11 rounded-sm bg-transparent p-0 text-right font-mono text-sm text-paper outline-none placeholder:text-ink-400 focus-visible:shadow-focus disabled:cursor-not-allowed";

export interface SheetOverviewProps {
  data?: CharacterData;
  catalog: OrdemCatalog | null;
  disabled: boolean;
  horror: boolean;
  horrorLocked: boolean;
  onHorrorChange: (horror: boolean) => void;
  movementMeters?: number | null;
  onPatch: (partial: Partial<CharacterData>) => void;
}

export function SheetOverview({
  data,
  catalog,
  disabled,
  horror,
  horrorLocked,
  onHorrorChange,
  movementMeters,
  onPatch,
}: SheetOverviewProps) {
  const klass = catalog?.findClass(data?.klass?.id);
  const maxVitals =
    data && klass && catalog
      ? classVitals(
          klass,
          data.attributes,
          data.progression.nex,
          catalog.nexLevels,
        )
      : null;

  return (
    <aside
      id="ps-overview"
      className="grid gap-6.5 max-[820px]:grid-cols-2 max-[820px]:gap-6 max-[520px]:flex max-[520px]:flex-col"
    >
      <AttributesSection
        data={data}
        catalog={catalog}
        disabled={disabled}
        movementMeters={movementMeters}
        onPatch={onPatch}
      />
      <ResourcesSection
        data={data}
        maxVitals={maxVitals}
        disabled={disabled}
        horror={horror}
        horrorLocked={horrorLocked}
        onHorrorChange={onHorrorChange}
        onVitalsChange={(vitals) => onPatch({ vitals })}
      />
    </aside>
  );
}

function AttributesSection({
  data,
  catalog,
  disabled,
  movementMeters,
  onPatch,
}: Pick<
  SheetOverviewProps,
  "data" | "catalog" | "disabled" | "movementMeters" | "onPatch"
>) {
  const nex = data?.progression.nex;
  const knownNex = catalog?.nexLevels.some((level) => level.nex === nex);

  return (
    <section
      aria-label="Atributos"
      className="max-[820px]:row-span-2 max-[520px]:w-full"
    >
      <div className="max-w-[310px]">
        <AttributeStar
          data={data?.attributes ?? null}
          disabled={disabled}
          onChange={(key, value) => {
            if (data && Number.isFinite(value))
              onPatch({
                attributes: {
                  ...data.attributes,
                  [key]: Math.max(0, Math.min(10, value)),
                },
              });
          }}
        />
      </div>
      <div className="grid grid-cols-[76px_1fr_1fr] items-end gap-3.5 pt-3">
        <Field label="NEX" htmlFor="ps-nex">
          <NativeSelect
            id="ps-nex"
            value={nex ?? ""}
            disabled={disabled || !catalog}
            onChange={(event) =>
              onPatch({ progression: { nex: Number(event.target.value) } })
            }
          >
            <option value="" disabled>
              —
            </option>
            {catalog?.nexLevels.map((level) => (
              <option key={level.nex} value={level.nex}>
                {level.nex}%
              </option>
            ))}
            {nex !== undefined && !knownNex && (
              <option value={nex}>{nex}%</option>
            )}
          </NativeSelect>
        </Field>
        <Stat
          label="Limite / turno"
          value={
            nex !== undefined && catalog?.nexLevels.length
              ? effortLimitForNex(catalog.nexLevels, nex)
              : "—"
          }
        />
        <Stat
          label="Deslocamento"
          value={movementMeters == null ? "—" : `${movementMeters} m`}
        />
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <span className="mb-2.25 block text-[10px] text-ink-400">{label}</span>
      <strong className="flex min-h-9 items-center font-mono text-lg font-normal">
        {value}
      </strong>
    </div>
  );
}

function ResourcesSection({
  data,
  maxVitals,
  disabled,
  horror,
  horrorLocked,
  onHorrorChange,
  onVitalsChange,
}: {
  data?: CharacterData;
  maxVitals: MaxVitals;
  disabled: boolean;
  horror: boolean;
  horrorLocked: boolean;
  onHorrorChange: (horror: boolean) => void;
  onVitalsChange: (vitals: Vitals) => void;
}) {
  const visibleVitals: VitalKey[] = horror ? ["pv", "pd"] : ["pv", "san", "pe"];

  return (
    <section
      aria-labelledby="ps-resources-title"
      className="border-t border-line-strong pt-4.5"
    >
      <div className={SECTION_TITLE}>
        <h2 id="ps-resources-title" className={SECTION_HEADING}>
          Recursos
        </h2>
      </div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <label
          htmlFor="ps-horror"
          className="cursor-pointer text-xs text-ink-200"
        >
          Sobrevivendo ao Horror
        </label>
        <Switch
          id="ps-horror"
          checked={horror}
          disabled={horrorLocked}
          onCheckedChange={(checked) => onHorrorChange(checked)}
        />
      </div>
      {visibleVitals.map((vital) => (
        <ResourceTrack
          key={vital}
          vital={vital}
          value={data?.vitals[vital]}
          max={maxVitals?.[vital]}
          disabled={disabled}
          onChange={(next) =>
            data && onVitalsChange({ ...data.vitals, [vital]: next })
          }
        />
      ))}
    </section>
  );
}

function ResourceTrack({
  vital,
  value,
  max,
  disabled,
  onChange,
}: {
  vital: VitalKey;
  value?: number;
  max?: number | null;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  const label = VITAL_LABELS[vital];
  const colors = VITAL_COLORS[vital];
  const fill =
    max && value != null ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const atMax = max != null && value != null && value >= max;

  function update(next: number) {
    if (!Number.isFinite(next)) return;
    onChange(Math.max(0, max == null ? next : Math.min(max, next)));
  }

  return (
    <div className="mt-4.5">
      <label
        htmlFor={`ps-${vital}`}
        className="mb-1.75 block text-[11px] text-ink-200"
      >
        {label}
      </label>
      <div
        className={cn(
          "relative isolate flex min-h-10 items-center justify-between overflow-hidden rounded-[3px] border",
          colors.bar,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 -z-10 transition-[width] duration-[140ms] ease-out motion-reduce:transition-none",
            colors.fill,
          )}
          style={{ width: `${fill}%` }}
        />
        <Button
          size="icon-sm"
          variant="ghost"
          className={STEP_BUTTON}
          aria-label={`Diminuir ${label}`}
          disabled={disabled || !value}
          onClick={() => update((value ?? 0) - 1)}
        >
          <LuMinus />
        </Button>
        <div className="flex items-center justify-center gap-1.25 font-mono text-sm">
          <input
            id={`ps-${vital}`}
            type="number"
            min={0}
            max={max ?? undefined}
            value={value ?? ""}
            placeholder="—"
            disabled={disabled}
            className={AMOUNT_INPUT}
            onChange={(event) => update(Number(event.target.value))}
          />
          <span className="min-w-11">/ {max ?? "—"}</span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          className={STEP_BUTTON}
          aria-label={`Aumentar ${label}`}
          disabled={disabled || atMax}
          onClick={() => update((value ?? 0) + 1)}
        >
          <LuPlus />
        </Button>
      </div>
    </div>
  );
}
