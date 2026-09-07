import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreIcon } from "../../campaigns/glyphs";

export interface LibraryTileItem {
  id: string;
  name: string;
  meta: string;
  color?: string;
  frame?: "circle" | "square" | "none";
  imageUrl?: string;
  widthCells: number;
  heightCells: number;
  hasSheet?: boolean;
}

const STRETCHED_LINK =
  "after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-tally-500";

const PLATE_CELLS = 3;
const CELL_PX = 34;

function percent(cells: number): string {
  const raw = (cells / PLATE_CELLS) * 100;
  return `${Math.max(16, Math.min(92, raw))}%`;
}

export function LibraryTile({
  item,
  href,
  selected,
  onToggle,
  onDuplicate,
  onDelete,
}: {
  item: LibraryTileItem;
  href: string;
  selected: boolean;
  onToggle: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}) {
  const frame = item.frame ?? "square";
  const hasMenu = Boolean(onDuplicate || onDelete);

  return (
    <li
      className={`group relative flex flex-col gap-2 rounded-lg border p-(--tile-pad) transition-colors ${
        selected
          ? "border-tally-500 bg-tally-soft"
          : "border-line-soft bg-ink-900 hover:border-line-strong"
      }`}
    >
      <div className="relative z-1 flex h-6 items-center justify-between">
        <input
          type="checkbox"
          checked={selected}
          aria-label={`Selecionar ${item.name}`}
          onChange={onToggle}
          className={`size-4 accent-tally-500 transition-opacity ${
            selected
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
          }`}
        />
        {hasMenu ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className={buttonVariants({ variant: "ghost", size: "icon-xs" })}
                  aria-label={`Ações de ${item.name}`}
                />
              }
            >
              <MoreIcon size={13} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onDuplicate ? (
                <DropdownMenuItem onClick={onDuplicate}>Duplicar</DropdownMenuItem>
              ) : null}
              {onDuplicate && onDelete ? <DropdownMenuSeparator /> : null}
              {onDelete ? (
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  Excluir
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="grid aspect-square w-full place-items-center overflow-hidden rounded-md border border-line-soft bg-ink-950"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: `${CELL_PX}px ${CELL_PX}px`,
        }}
      >
        <span
          className="grid place-items-center overflow-hidden"
          style={{
            width: percent(item.widthCells),
            height: percent(item.heightCells),
            borderRadius: frame === "circle" ? "999px" : frame === "square" ? 4 : 0,
            background:
              item.imageUrl || frame === "none" ? "transparent" : item.color,
            border:
              item.imageUrl || frame === "none"
                ? "none"
                : "2px solid rgba(255,255,255,0.24)",
          }}
        >
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" loading="lazy" className="size-full object-contain" />
          ) : (
            <span className="font-cond text-base font-bold text-ink-950">
              {item.name.trim().slice(0, 2).toUpperCase() || "?"}
            </span>
          )}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-paper">
            <Link
              to={href}
              className={`transition-colors group-hover:text-tally-400 ${STRETCHED_LINK}`}
            >
              {item.name}
            </Link>
          </p>
          {item.hasSheet ? (
            <span
              className="eyebrow shrink-0 rounded-sm bg-tally-soft px-1 py-0.5 text-tally-400"
              title="Este token tem ficha"
            >
              Ficha
            </span>
          ) : null}
        </div>
        <p className="numeral truncate text-micro text-ink-500">{item.meta}</p>
      </div>
    </li>
  );
}
