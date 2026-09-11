import { useState } from "react";
import { Input } from "@/components/Input";
import { NativeSelect } from "@/components/NativeSelect";
import { skills } from "@/helpers/bestiary/ordemParanormal";
import type { CharacterData } from "@/types/character";
import { LuTrash2 } from "react-icons/lu";

export function SheetSkills({
  data,
  disabled,
  onChange,
}: {
  data: CharacterData;
  disabled: boolean;
  onChange: (skills: CharacterData["skills"]) => void;
}) {
  const [adding, setAdding] = useState("");

  const active = skills.filter((skill) => data.skills[skill.key] !== undefined);
  const available = skills.filter((skill) => data.skills[skill.key] === undefined);

  function setValue(key: string, field: "trained" | "other", value: number) {
    const current = data.skills[key] ?? { trained: 0, other: 0 };
    onChange({ ...data.skills, [key]: { ...current, [field]: value } });
  }

  function drop(key: string) {
    const next = { ...data.skills };
    delete next[key];
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-400">
          {active.length === 0
            ? "Nenhuma perícia"
            : `${active.length} ${active.length === 1 ? "perícia" : "perícias"}`}
        </span>
        <NativeSelect
          aria-label="Adicionar perícia"
          value={adding}
          disabled={disabled || available.length === 0}
          onChange={(event) => {
            const key = event.target.value;
            setAdding("");
            if (key) onChange({ ...data.skills, [key]: { trained: 0, other: 0 } });
          }}
          className="ml-auto w-auto max-w-56"
        >
          <option value="">Adicionar perícia…</option>
          {available.map((skill) => (
            <option key={skill.key} value={skill.key}>
              {skill.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      {active.length === 0 ? (
        <p className="text-sm text-ink-400">Nenhuma perícia treinada ainda.</p>
      ) : (
        <>
          <div className="hidden items-center gap-2 px-3 sm:flex">
            <span className="eyebrow flex-1 text-ink-500">Perícia</span>
            <span className="eyebrow w-16 text-center text-ink-500">Treino</span>
            <span className="eyebrow w-16 text-center text-ink-500">Outros</span>
            <span className="eyebrow w-12 text-center text-ink-500">Total</span>
            <span aria-hidden="true" className="w-7 shrink-0" />
          </div>

          <ul className="flex list-none flex-col gap-1.5 p-0 sm:gap-1">
            {active.map((skill) => {
              const entry = data.skills[skill.key];
              const total = entry.trained + entry.other;

              return (
                <li
                  key={skill.key}
                  className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-md border border-line-soft bg-ink-900 px-3 py-2 sm:flex-nowrap sm:py-1.5"
                >
                  <span className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-auto">
                    <span className="truncate text-sm text-paper">{skill.label}</span>
                    <span className="numeral shrink-0 text-micro text-ink-400">
                      {skill.attribute}
                    </span>
                  </span>

                  <Input
                    type="number"
                    aria-label={`Treino em ${skill.label}`}
                    className="h-7 w-16 shrink-0 text-center"
                    disabled={disabled}
                    value={entry.trained}
                    onChange={(event) =>
                      setValue(skill.key, "trained", Number(event.target.value))
                    }
                  />
                  <Input
                    type="number"
                    aria-label={`Outros em ${skill.label}`}
                    className="h-7 w-16 shrink-0 text-center"
                    disabled={disabled}
                    value={entry.other}
                    onChange={(event) =>
                      setValue(skill.key, "other", Number(event.target.value))
                    }
                  />
                  <span className="numeral w-12 shrink-0 text-center text-sm text-paper">
                    {total >= 0 ? `+${total}` : total}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remover ${skill.label}`}
                    disabled={disabled}
                    onClick={() => drop(skill.key)}
                    className="ml-auto grid size-7 shrink-0 place-items-center rounded-sm text-ink-500 transition-colors hover:bg-white/[0.07] hover:text-alarm-400 disabled:pointer-events-none disabled:opacity-40 sm:ml-0"
                  >
                    <LuTrash2 size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
