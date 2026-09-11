import { useRef } from "react";
import { LuChevronDown, LuChevronUp, LuDices } from "react-icons/lu";
import { Button } from "@/components/Button";
import type { RollResult } from "@/helpers/dice";
import { EMPTY_NOTE } from "@/pages/character/components/sheetClasses";

const TRIGGER_TEXT = "font-mono text-[10px] text-ink-300";

function formatModifier(modifier: number) {
  if (modifier === 0) return "";
  return ` ${modifier >= 0 ? "+" : "−"} ${Math.abs(modifier)}`;
}

export function SheetDiceDrawer({
  open,
  onOpenChange,
  rolls,
  onClear,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rolls: RollResult[];
  onClear: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <aside
      aria-label="Histórico de dados"
      className="absolute right-0 bottom-full flex w-[min(280px,100%)] flex-col-reverse items-stretch drop-shadow-[0_-5px_18px_#0005]"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          onOpenChange(false);
          trigger.current?.focus();
        }
      }}
    >
      <Button
        ref={trigger}
        variant="secondary"
        className="h-9 w-full justify-between self-stretch rounded-none border border-b-0 border-line-strong"
        aria-expanded={open}
        aria-controls="ps-dice-content"
        onClick={() => onOpenChange(!open)}
      >
        <LuDices />
        <span className={TRIGGER_TEXT}>Histórico de rolagens</span>
        {rolls.length > 0 && (
          <span className={TRIGGER_TEXT}>{rolls.length}</span>
        )}
        {open ? <LuChevronDown /> : <LuChevronUp />}
      </Button>
      {open && (
        <div
          id="ps-dice-content"
          className="max-h-[min(280px,55dvh)] origin-bottom animate-[rise-in_160ms_ease-out] overflow-y-auto rounded-t-[6px] border border-line-strong bg-ink-900 p-3 motion-reduce:animate-none"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">Rolagens</h2>
            <Button
              size="xs"
              variant="ghost"
              disabled={!rolls.length}
              onClick={onClear}
            >
              Limpar
            </Button>
          </div>
          <div
            role="log"
            aria-label="Histórico de rolagens"
            className="my-1.5 max-h-45 min-h-16 overflow-y-auto"
          >
            {rolls.length === 0 ? (
              <p className={EMPTY_NOTE}>Nenhuma rolagem.</p>
            ) : (
              rolls.map((roll) => <RollEntry key={roll.id} roll={roll} />)
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

function RollEntry({ roll }: { roll: RollResult }) {
  return (
    <article className="flex items-center gap-4 border-t border-line py-3">
      <div className="min-w-0">
        <strong className="text-xs font-medium">
          {roll.label || "Rolagem"}
        </strong>
        <small className="my-1.25 block font-mono text-[11px] text-ink-300 wrap-anywhere">
          {roll.rolls.join(" · ")}
          {formatModifier(roll.modifier)}
        </small>
        <time className="font-mono text-[9px] text-ink-400">
          {roll.timestamp}
        </time>
      </div>
      <b className="ml-auto font-mono text-2xl font-normal">{roll.total}</b>
    </article>
  );
}
