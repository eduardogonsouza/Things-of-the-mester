import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import { normalizeCharacter } from "@/helpers/character/normalize";
import type { Character } from "@/types/api";
import { LuEllipsis, LuPlus } from "react-icons/lu";

const STRETCHED_LINK =
  "after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-tally-500";

function summary(character: Character): string {
  const { data } = normalizeCharacter(character.data);
  const parts = [
    data.klass?.label,
    data.origin?.label,
    `NEX ${data.progression.nex}%`,
  ].filter((part): part is string => Boolean(part));
  return parts.join(" · ");
}

export function CharacterCard({
  character,
  onArchive,
}: {
  character: Character;
  onArchive: (character: Character) => void;
}) {
  const { data } = normalizeCharacter(character.data);

  return (
    <article className="group relative flex min-h-44 flex-col gap-3 rounded-lg border border-line-soft bg-ink-900 p-5 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <span className="eyebrow text-ink-500">
          {character.playerName || "Sem jogador"}
        </span>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={buttonVariants({
                  variant: "ghost",
                  size: "icon-sm",
                  className: "relative z-1 -mt-1 -mr-1",
                })}
                aria-label={`Ações de ${character.name}`}
              />
            }
          >
            <LuEllipsis size={14} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem variant="destructive" onClick={() => onArchive(character)}>
              Mover para a lixeira
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h2 className="font-cond text-xl leading-tight font-bold tracking-[0.02em] text-paper uppercase">
        <Link to={`/fichas/${character.id}`} className={STRETCHED_LINK}>
          {character.name}
        </Link>
      </h2>

      <p className="text-sm text-ink-400">{summary(character)}</p>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line-soft pt-3">
        <Stat label="PV" value={data.vitals.pv} />
        {data.resource === "pd" ? (
          <Stat label="PD" value={data.vitals.pd} />
        ) : (
          <>
            <Stat label="PE" value={data.vitals.pe} />
            <Stat label="SAN" value={data.vitals.san} />
          </>
        )}
        <span
          className="numeral ml-auto text-micro text-ink-500"
          title={formatUpdatedAtTitle(character.updatedAt)}
        >
          {formatUpdatedAt(character.updatedAt)}
        </span>
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span className="numeral text-micro text-ink-300">
      {label} {value}
    </span>
  );
}

export function NewCharacterCard({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="eyebrow flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-ink-950/40 p-5 text-ink-400 transition-colors hover:border-line-strong hover:text-paper"
    >
      <LuPlus size={18} />
      Novo personagem
    </Link>
  );
}

export function CharacterGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(272px,1fr))] gap-(--list-gap)">
      {children}
    </div>
  );
}
