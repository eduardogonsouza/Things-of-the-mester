import type { ReactNode } from "react";
import {
  LuBackpack,
  LuBookOpen,
  LuCamera,
  LuDices,
  LuFileText,
  LuSparkles,
  LuSwords,
} from "react-icons/lu";
import { cn } from "@/helpers/cn";

export const CONTENT_TABS = [
  "Combate",
  "Habilidades",
  "Rituais",
  "Inventário",
  "Descrição",
] as const;
const COMPACT_TABS = ["Personagem", ...CONTENT_TABS] as const;
const NARROW_TABS = ["Personagem", "Perícias", ...CONTENT_TABS] as const;

export type SheetTab = (typeof NARROW_TABS)[number];
export type ContentTab = (typeof CONTENT_TABS)[number];
export type SheetTabsVariant = "inline" | "dock";

const TAB_ICONS: Record<SheetTab, ReactNode> = {
  Personagem: <LuCamera />,
  Perícias: <LuDices />,
  Combate: <LuSwords />,
  Habilidades: <LuSparkles />,
  Rituais: <LuBookOpen />,
  Inventário: <LuBackpack />,
  Descrição: <LuFileText />,
};

const LIST_CLASSES: Record<SheetTabsVariant, string> = {
  inline: "flex gap-4.25 overflow-x-auto border-b border-line",
  dock: "flex gap-1 rounded-t-lg border border-b-0 border-line-strong bg-ink-900 px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))]",
};

const TAB_CLASSES: Record<SheetTabsVariant, string> = {
  inline:
    "whitespace-nowrap border-b-2 border-transparent pt-1 pb-3.5 text-[11px] text-ink-400 aria-selected:border-tally-400 aria-selected:text-paper",
  dock: "flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1.25 rounded-md text-ink-400 hover:bg-ink-800 hover:text-paper aria-selected:bg-ink-750 aria-selected:text-paper aria-selected:shadow-[inset_0_0_0_1px_var(--color-line)]",
};

const NAVIGATION_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];

export function tabsFor(
  compact: boolean,
  narrow: boolean,
): readonly SheetTab[] {
  if (narrow) return NARROW_TABS;
  return compact ? COMPACT_TABS : CONTENT_TABS;
}

export function isContentTab(tab: SheetTab): tab is ContentTab {
  return (CONTENT_TABS as readonly SheetTab[]).includes(tab);
}

export function tabId(tab: SheetTab) {
  return `ps-tab-${tab}`;
}

function neighbourIndex(key: string, index: number, count: number) {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return (index + (key === "ArrowRight" ? 1 : -1) + count) % count;
}

export interface SheetTabsProps {
  tabs: readonly SheetTab[];
  selected: SheetTab;
  variant: SheetTabsVariant;
  controls: (tab: SheetTab) => string;
  onSelect: (tab: SheetTab) => void;
}

export function SheetTabs({
  tabs,
  selected,
  variant,
  controls,
  onSelect,
}: SheetTabsProps) {
  const docked = variant === "dock";
  return (
    <div
      role="tablist"
      aria-label="Seções da ficha"
      className={LIST_CLASSES[variant]}
    >
      {tabs.map((name, index) => (
        <button
          key={name}
          type="button"
          role="tab"
          id={tabId(name)}
          aria-selected={selected === name}
          aria-label={name}
          title={name}
          aria-controls={controls(name)}
          tabIndex={selected === name ? 0 : -1}
          className={cn(
            "cursor-pointer outline-none focus-visible:shadow-focus",
            TAB_CLASSES[variant],
          )}
          onClick={() => onSelect(name)}
          onKeyDown={(event) => {
            if (!NAVIGATION_KEYS.includes(event.key)) return;
            event.preventDefault();
            const next = tabs[neighbourIndex(event.key, index, tabs.length)];
            onSelect(next);
            document
              .getElementById(tabId(next))
              ?.focus({ preventScroll: true });
          }}
        >
          {docked && (
            <span
              aria-hidden="true"
              className="flex items-center justify-center [&_svg]:size-4.5"
            >
              {TAB_ICONS[name]}
            </span>
          )}
          <span
            className={
              docked
                ? "block max-w-full truncate text-[10px] leading-tight max-[520px]:text-[9px]"
                : undefined
            }
          >
            {name}
          </span>
        </button>
      ))}
    </div>
  );
}
