import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Campaign } from "../../../api/types";
import { formatUpdatedAt, formatUpdatedAtTitle } from "../../shell/formatDate";
import { MoreIcon, PlusIcon } from "../glyphs";

const STRETCHED_LINK =
  "after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-tally-500";

export function CampaignCard({
  campaign,
  tableCount,
  readyCount,
  loading,
  onEdit,
  onArchive,
}: {
  campaign: Campaign;
  tableCount: number;
  readyCount: number;
  loading: boolean;
  onEdit: (campaign: Campaign) => void;
  onArchive: (campaign: Campaign, tables: number) => void;
}) {
  return (
    <article
      className={`group relative flex min-h-44 flex-col gap-3 rounded-lg border border-line-soft bg-ink-900 p-5 transition-colors hover:border-line-strong ${
        readyCount > 0 ? "tally-bar before:rounded-l-lg" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="eyebrow text-ink-500">Campanha</span>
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
                aria-label={`Ações de ${campaign.name}`}
              />
            }
          >
            <MoreIcon size={14} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(campaign)}>
              Editar campanha
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onArchive(campaign, tableCount)}
            >
              Arquivar campanha
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h2 className="font-cond text-xl leading-tight font-bold tracking-[0.02em] text-paper uppercase">
        <Link
          to={`/campaigns/${campaign.id}`}
          className={`transition-colors group-hover:text-tally-400 ${STRETCHED_LINK}`}
        >
          {campaign.name}
        </Link>
      </h2>

      {campaign.description ? (
        <p className="line-clamp-3 text-sm text-ink-400">{campaign.description}</p>
      ) : (
        <p className="text-sm text-ink-600 italic">Sem descrição.</p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line-soft pt-3">
        <span className="numeral text-micro text-ink-300">
          {loading
            ? "…"
            : `${tableCount} ${tableCount === 1 ? "mesa" : "mesas"}`}
        </span>
        {readyCount > 0 ? (
          <span className="numeral text-micro text-tally-400">
            · {readyCount} pronta{readyCount === 1 ? "" : "s"}
          </span>
        ) : null}
        <span
          className="numeral ml-auto text-micro text-ink-500"
          title={formatUpdatedAtTitle(campaign.updatedAt)}
        >
          {formatUpdatedAt(campaign.updatedAt)}
        </span>
      </div>
    </article>
  );
}

export function NewCampaignCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="eyebrow flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-ink-950/40 p-5 text-ink-500 transition-colors hover:border-tally-line hover:text-tally-400"
    >
      <PlusIcon size={18} />
      Nova campanha
    </button>
  );
}

export function CampaignGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(272px,1fr))] gap-(--list-gap)">
      {children}
    </div>
  );
}
