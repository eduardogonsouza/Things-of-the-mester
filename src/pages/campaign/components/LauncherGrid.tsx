import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";

export interface LauncherTileSpec {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  to?: string;
  onClick?: () => void;
  external?: boolean;
  live?: boolean;
  disabled?: boolean;
}

const TILE =
  "group flex h-26 w-full flex-col items-center rounded-lg border border-line-soft bg-ink-900 px-2 pt-3 pb-2.5 text-center transition-colors hover:border-line-strong hover:bg-ink-850 disabled:pointer-events-none disabled:opacity-40";

function TileBody({
  icon: Icon,
  label,
  live,
}: {
  icon: ComponentType<{ size?: number }>;
  label: string;
  live?: boolean;
}) {
  return (
    <>
      <span
        className={`grid flex-1 place-items-center ${
          live ? "text-tally-400" : "text-ink-300 transition-colors group-hover:text-paper"
        }`}
      >
        <Icon size={26} />
      </span>
      <span className="eyebrow line-clamp-2 leading-tight text-ink-300 transition-colors group-hover:text-paper">
        {label}
      </span>
    </>
  );
}

export function LauncherGrid({ tiles }: { tiles: LauncherTileSpec[] }) {
  return (
    <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2.5 p-0">
      {tiles.map((tile) => (
        <li key={tile.id}>{renderTile(tile)}</li>
      ))}
    </ul>
  );
}

function renderTile(tile: LauncherTileSpec): ReactNode {
  const body = <TileBody icon={tile.icon} label={tile.label} live={tile.live} />;

  if (tile.to && !tile.disabled) {
    return tile.external ? (
      <a href={tile.to} target="_blank" rel="noreferrer" className={TILE}>
        {body}
      </a>
    ) : (
      <Link to={tile.to} className={TILE}>
        {body}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={TILE}
      disabled={tile.disabled}
      onClick={tile.onClick}
    >
      {body}
    </button>
  );
}
