import { Avatar } from "@/components/Avatar";
import { buttonVariants } from "@/components/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import type { CampaignMember, CampaignRole } from "@/types/api";
import { LuEllipsis } from "react-icons/lu";

const ROLE_LABEL: Record<CampaignRole, string> = {
  master: "Mestre",
  player: "Jogador",
};

function initialOf(member: CampaignMember): string {
  const source = member.displayName?.trim();
  return source ? source[0].toUpperCase() : "?";
}

export function RosterRow({
  member,
  self,
  manageable,
  onChangeRole,
  onRemove,
}: {
  member: CampaignMember;
  self: boolean;
  manageable: boolean;
  onChangeRole: (member: CampaignMember, role: CampaignRole) => void;
  onRemove: (member: CampaignMember) => void;
}) {
  const name = member.displayName?.trim() || "Sem nome";
  const promotable = manageable && member.role === "player";
  const demotable = manageable && member.role === "master" && !member.creator;
  const removable = manageable && !member.creator && !self;

  return (
    <li className="flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-900">
      <Avatar initial={initialOf(member)} tone="neutral" />

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm text-paper">
          {name}
          {self ? <span className="text-ink-400"> · você</span> : null}
        </span>
        <span className="flex items-center gap-1.5 text-micro text-ink-400">
          <span
            className={
              member.role === "master" ? "font-medium text-ink-200" : undefined
            }
          >
            {ROLE_LABEL[member.role]}
          </span>
          {member.creator ? <span>· criou a campanha</span> : null}
        </span>
      </span>

      <span
        className="numeral hidden shrink-0 text-micro text-ink-400 sm:block"
        title={formatUpdatedAtTitle(member.joinedAt)}
      >
        entrou {formatUpdatedAt(member.joinedAt)}
      </span>

      {promotable || demotable || removable ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label={`Ações de ${name}`}
              />
            }
          >
            <LuEllipsis size={14} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {promotable ? (
              <DropdownMenuItem onClick={() => onChangeRole(member, "master")}>
                Promover a mestre
              </DropdownMenuItem>
            ) : null}
            {demotable ? (
              <DropdownMenuItem onClick={() => onChangeRole(member, "player")}>
                Tornar jogador
              </DropdownMenuItem>
            ) : null}
            {removable ? (
              <>
                {promotable || demotable ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem variant="destructive" onClick={() => onRemove(member)}>
                  Remover da campanha
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0" />
      )}
    </li>
  );
}
