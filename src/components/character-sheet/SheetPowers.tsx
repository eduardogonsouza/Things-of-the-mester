import { useState } from "react";
import { NativeSelect } from "@/components/NativeSelect";
import { PowerText } from "@/components/character-sheet/PowerText";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import type { CharacterData, ContentRef } from "@/types/character";
import { LuTrash2 } from "react-icons/lu";

export function SheetPowers({
  data,
  catalog,
  disabled,
  onChange,
}: {
  data: CharacterData;
  catalog: OrdemCatalog;
  disabled: boolean;
  onChange: (powers: ContentRef[]) => void;
}) {
  const [adding, setAdding] = useState("");
  const powers = catalog.powers;

  const taken = new Set(data.powers.map((power) => power.id));
  const classId = data.klass?.id ?? null;
  const available = powers.filter(
    (power) =>
      !taken.has(power.id) &&
      power.kind !== "origem" &&
      (power.classId === null || power.classId === classId),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-ink-400">
          {data.powers.length === 0
            ? "Nenhum poder"
            : `${data.powers.length} ${data.powers.length === 1 ? "poder" : "poderes"}`}
        </span>
        <NativeSelect
          aria-label="Adicionar poder"
          className="w-auto"
          value={adding}
          disabled={disabled || available.length === 0}
          onChange={(event) => {
            const id = event.target.value;
            setAdding("");
            const power = catalog.findPower(id);
            if (power) onChange([...data.powers, { id: power.id, label: power.name }]);
          }}
        >
          <option value="">Adicionar poder…</option>
          {available.map((power) => (
            <option key={power.id} value={power.id}>
              {power.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      {data.powers.length === 0 ? null : (
        <ul className="flex list-none flex-col gap-1.5 p-0">
          {data.powers.map((ref) => {
            const power = catalog.findPower(ref.id);

            return (
              <li
                key={ref.id}
                className="flex items-start gap-2 rounded-md border border-line-soft bg-ink-900 px-3 py-2"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-paper">
                    {power ? power.name : ref.label}
                  </span>
                  {power ? (
                    <PowerText power={power} catalog={catalog} tone="muted" />
                  ) : (
                    <span className="text-xs text-ink-400">
                      Este poder não está no catálogo carregado.
                    </span>
                  )}
                  {power?.prerequisites ? (
                    <span className="text-micro text-ink-400">
                      Pré-requisito: {power.prerequisites}
                    </span>
                  ) : null}
                </span>

                <button
                  type="button"
                  aria-label={`Remover ${power ? power.name : ref.label}`}
                  disabled={disabled}
                  onClick={() =>
                    onChange(data.powers.filter((entry) => entry.id !== ref.id))
                  }
                  className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-500 transition-colors hover:bg-white/[0.07] hover:text-alarm-400 disabled:pointer-events-none disabled:opacity-40"
                >
                  <LuTrash2 size={13} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
