import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Tabletop } from "../../../api/types";
import { formatUpdatedAt, formatUpdatedAtTitle } from "../../shell/formatDate";
import { MoreIcon, PlusIcon, TvIcon } from "../glyphs";

const STRETCHED_LINK =
  "after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-tally-500";

export function TabletopCard({
  tabletop,
  canMove,
  onRename,
  onOpenPrep,
  onMove,
  onArchive,
}: {
  tabletop: Tabletop;
  canMove: boolean;
  onRename: (tabletop: Tabletop) => void;
  onOpenPrep: (tabletop: Tabletop) => void;
  onMove: (tabletop: Tabletop) => void;
  onArchive: (tabletop: Tabletop) => void;
}) {
  const ready = Boolean(tabletop.snapshotUpdatedAt);

  return (
    <article
      className={`group relative flex flex-col gap-3 rounded-lg border border-line-soft bg-ink-900 p-4 transition-colors hover:border-line-strong ${
        ready ? "tally-bar before:rounded-l-lg" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`eyebrow ${ready ? "text-tally-400" : "text-ink-500"}`}
          title={ready ? "Já tem conteúdo" : "Ainda sem cenas"}
        >
          {ready ? "Pronta" : "Vazia"}
        </span>
        <span
          className="numeral shrink-0 text-micro text-ink-500"
          title={formatUpdatedAtTitle(tabletop.snapshotUpdatedAt ?? tabletop.updatedAt)}
        >
          {ready ? formatUpdatedAt(tabletop.snapshotUpdatedAt) : "—"}
        </span>
      </div>

      <h3 className="min-w-0 font-cond text-lg leading-tight font-bold tracking-[0.02em] text-paper uppercase">
        <Link
          to={`/tabletop/${tabletop.id}`}
          className={`transition-colors group-hover:text-tally-400 ${STRETCHED_LINK}`}
        >
          {tabletop.name}
        </Link>
      </h3>

      <div className="relative z-1 mt-auto flex items-center gap-1 pt-1">
        <Link
          to={`/tabletop/${tabletop.id}/players`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          title="Abrir a tela dos jogadores"
          aria-label={`Tela dos jogadores de ${tabletop.name}`}
        >
          <TvIcon size={14} />
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={buttonVariants({
                  variant: "ghost",
                  size: "icon-sm",
                  className: "ml-auto",
                })}
                aria-label={`Ações de ${tabletop.name}`}
              />
            }
          >
            <MoreIcon size={14} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onRename(tabletop)}>
              Renomear
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenPrep(tabletop)}>
              Notas e preparo
            </DropdownMenuItem>
            {canMove ? (
              <DropdownMenuItem onClick={() => onMove(tabletop)}>
                Mover para…
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => onArchive(tabletop)}>
              Arquivar mesa
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export function NewTabletopCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="eyebrow flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-ink-950/40 p-4 text-ink-500 transition-colors hover:border-tally-line hover:text-tally-400"
    >
      <PlusIcon size={16} />
      Nova mesa
    </button>
  );
}

export function TabletopGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-(--list-gap)">
      {children}
    </div>
  );
}
