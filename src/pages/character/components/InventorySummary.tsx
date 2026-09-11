import { Field } from "@/components/Field";
import { Input } from "@/components/Input";
import { cn } from "@/helpers/cn";
import type { CharacterData } from "@/types/character";
import type { PatenteDef } from "@/helpers/ordem/types";

const CATEGORIES = ["I", "II", "III", "IV"] as const;

const VALUE_BOX =
  "flex min-h-9 items-center rounded-md border border-line px-2.5 py-1.5 text-xs";
const CELL = "border-b border-line px-1 py-2.5 text-center";
const HEADER_CELL = cn(CELL, "font-normal text-ink-400");
const ROW_HEADER = cn(HEADER_CELL, "text-left");
const VALUE_CELL = cn(CELL, "font-mono");

function countInCategory(data: CharacterData, category: string, index: number) {
  const aliases = [category, String(index + 1)];
  return data.inventory.items
    .filter((item) => aliases.includes(item.category.trim().toUpperCase()))
    .reduce((sum, item) => sum + item.quantity, 0);
}

export function InventorySummary({
  data,
  rank,
  capacity,
  disabled,
  onPrestigeChange,
}: {
  data?: CharacterData;
  rank: PatenteDef | null;
  capacity?: number | null;
  disabled: boolean;
  onPrestigeChange: (value: number) => void;
}) {
  const used = data?.inventory.items.reduce(
    (sum, item) => sum + item.slots * item.quantity,
    0,
  );

  return (
    <section
      aria-label="Limites do inventário"
      className="mb-6 grid gap-5 border-b border-line pb-5.5"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pontos de prestígio" htmlFor="ps-inventory-prestige">
          <Input
            id="ps-inventory-prestige"
            type="number"
            min={0}
            value={data?.inventory.prestige ?? ""}
            disabled={disabled}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value)) onPrestigeChange(Math.max(0, value));
            }}
          />
        </Field>
        <Field label="Patente">
          <output className={VALUE_BOX}>{rank?.name ?? "—"}</output>
        </Field>
      </div>
      <table className="w-full table-fixed border-collapse text-[11px]">
        <caption className="mb-2.5 text-left text-ink-300">
          Itens por categoria
        </caption>
        <thead>
          <tr>
            <th scope="col" className={cn(ROW_HEADER, "w-[42%]")}>
              Categoria
            </th>
            {CATEGORIES.map((category) => (
              <th key={category} scope="col" className={HEADER_CELL}>
                {category}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={ROW_HEADER}>
              Limite de itens
            </th>
            {CATEGORIES.map((category) => (
              <td key={category} className={VALUE_CELL}>
                {rank?.itemLimits[category] ?? "—"}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ROW_HEADER}>
              No inventário
            </th>
            {CATEGORIES.map((category, index) => (
              <td key={category} className={VALUE_CELL}>
                {data ? countInCategory(data, category, index) : "—"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Limite de crédito">
          <output className={VALUE_BOX}>{rank?.creditLimit || "—"}</output>
        </Field>
        <Field label="Carga atual / máxima">
          <output className={VALUE_BOX}>
            {used ?? "—"} / {capacity ?? "—"}
          </output>
        </Field>
      </div>
    </section>
  );
}
