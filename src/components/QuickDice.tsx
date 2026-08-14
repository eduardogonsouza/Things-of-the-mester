import React, { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TrashIcon } from "./Icons";

export type DieType = "d4" | "d6" | "d8" | "d10" | "d12" | "d20" | "d100";

export interface RollResult {
  id: string;
  die: DieType;
  sides: number;
  count: number;
  modifier: number;
  rolls: number[];
  total: number;
  isCrit: boolean;
  isFail: boolean;
  timestamp: string;
  label?: string;
}

const DIE_SIDES: Record<DieType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
  d100: 100,
};

const DIE_ICONS: Record<DieType, string> = {
  d4: "▲",
  d6: "⚅",
  d8: "◆",
  d10: "◈",
  d12: "⬡",
  d20: "⬢",
  d100: "%",
};

const DICE_TYPES: DieType[] = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"];

export interface QuickDiceState {
  diceCount: number;
  modifier: number;
  currentResult: RollResult | null;
  history: RollResult[];
}

export const EMPTY_QUICK_DICE_STATE: QuickDiceState = {
  diceCount: 1,
  modifier: 0,
  currentResult: null,
  history: [],
};

export function QuickDice({
  onRollComplete,
  state,
  onStateChange,
  className,
}: {
  onRollComplete?: (result: RollResult) => void;
  state: QuickDiceState;
  onStateChange: React.Dispatch<React.SetStateAction<QuickDiceState>>;
  className?: string;
}) {
  const { diceCount, modifier, currentResult, history } = state;
  const [isRolling, setIsRolling] = useState(false);

  const setDiceCount = useCallback(
    (value: number | ((prev: number) => number)) =>
      onStateChange((prev) => ({
        ...prev,
        diceCount: typeof value === "function" ? value(prev.diceCount) : value,
      })),
    [onStateChange],
  );

  const setModifier = useCallback(
    (value: number | ((prev: number) => number)) =>
      onStateChange((prev) => ({
        ...prev,
        modifier: typeof value === "function" ? value(prev.modifier) : value,
      })),
    [onStateChange],
  );

  const rollDice = useCallback(
    (die: DieType) => {
      setIsRolling(true);
      const sides = DIE_SIDES[die];
      const count = Math.max(1, Math.min(20, diceCount));
      const mod = modifier || 0;

      const individualRolls: number[] = Array.from(
        { length: count },
        () => Math.floor(Math.random() * sides) + 1
      );

      const highest = Math.max(...individualRolls);
      const total = highest + mod;

      const isD20 = die === "d20";
      const isCrit = isD20 && highest === 20;
      const isFail = isD20 && highest === 1;

      const now = new Date();
      const timeStr = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      const newResult: RollResult = {
        id: `roll-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        die,
        sides,
        count,
        modifier: mod,
        rolls: individualRolls,
        total,
        isCrit,
        isFail,
        timestamp: timeStr,
      };

      setTimeout(() => {
        onStateChange((prev) => ({
          ...prev,
          currentResult: newResult,
          history: [newResult, ...prev.history].slice(0, 30),
        }));
        setIsRolling(false);
        onRollComplete?.(newResult);
      }, 350);
    },
    [diceCount, modifier, onRollComplete, onStateChange]
  );

  return (
    <div className={`quick-dice-panel ${className || ""}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
          DADOS POLIÉDRICOS
        </span>
        {history.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() =>
              onStateChange((prev) => ({
                ...prev,
                currentResult: null,
                history: [],
              }))
            }
            className="h-6 text-[10px] text-muted-foreground hover:text-rose-400 gap-1 px-1.5"
            title="Limpar histórico de rolagens"
          >
            <TrashIcon size={12} />
            Limpar
          </Button>
        )}
      </div>

      <div className="flex items-center gap-3 bg-black/40 p-2.5 rounded-lg border border-border">
        <div className="flex-1 flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-muted-foreground">
            Quantidade
          </label>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setDiceCount((c) => Math.max(1, c - 1))}
              disabled={diceCount <= 1}
            >
              -
            </Button>
            <Input
              type="number"
              min={1}
              max={20}
              value={diceCount}
              onChange={(e) => setDiceCount(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))}
              className="h-7 text-center font-bold text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setDiceCount((c) => Math.min(20, c + 1))}
              disabled={diceCount >= 20}
            >
              +
            </Button>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-muted-foreground">
            Modificador (+/-)
          </label>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setModifier((m) => m - 1)}
            >
              -
            </Button>
            <Input
              type="number"
              value={modifier}
              onChange={(e) => setModifier(parseInt(e.target.value, 10) || 0)}
              className="h-7 text-center font-bold text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => setModifier((m) => m + 1)}
            >
              +
            </Button>
          </div>
        </div>
      </div>

      <div className="quick-dice-grid">
        {DICE_TYPES.map((die) => (
          <button
            key={die}
            type="button"
            className={`dice-btn ${isRolling ? "animate-dice-roll" : ""}`}
            onClick={() => rollDice(die)}
            disabled={isRolling}
          >
            <span className="text-base leading-none text-primary">{DIE_ICONS[die]}</span>
            <span>{die.toUpperCase()}</span>
          </button>
        ))}
      </div>

      {currentResult && (
        <div
          className={`dice-result-banner ${
            currentResult.isCrit
              ? "border-emerald-400 bg-emerald-950/40 animate-dice-crit"
              : currentResult.isFail
                ? "border-rose-500 bg-rose-950/40 animate-dice-fail"
                : ""
          }`}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-muted-foreground">
              {currentResult.count > 1 ? `${currentResult.count}` : ""}
              {currentResult.die.toUpperCase()}
              {currentResult.modifier !== 0 ? ` ${currentResult.modifier > 0 ? "+" : ""}${currentResult.modifier}` : ""}
            </span>
            {currentResult.count > 1 && (
              <span className="text-[10px] text-muted-foreground">
                [{currentResult.rolls.join(", ")}] → maior:{" "}
                {Math.max(...currentResult.rolls)}
              </span>
            )}
            {currentResult.isCrit && (
              <span className="text-[10px] font-extrabold text-emerald-400 uppercase">
                Acerto Crítico! 🎯
              </span>
            )}
            {currentResult.isFail && (
              <span className="text-[10px] font-extrabold text-rose-400 uppercase">
                Falha Crítica! 💀
              </span>
            )}
          </div>

          <div
            className={`dice-result-val ${
              currentResult.isCrit ? "is-crit" : currentResult.isFail ? "is-fail" : ""
            }`}
          >
            {currentResult.total}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="flex flex-col gap-1.5 mt-2">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">
            Histórico Recente
          </span>
          <ScrollArea className="max-h-36">
            <div className="flex flex-col gap-1 pr-2">
              {history.map((item) => (
                <div key={item.id} className="dice-history-item">
                  <span className="font-semibold text-foreground">
                    {item.count > 1 ? `${item.count}` : ""}
                    {item.die.toUpperCase()}
                    {item.modifier !== 0 ? ` ${item.modifier > 0 ? "+" : ""}${item.modifier}` : ""}
                  </span>
                  <span className="text-[9px] text-muted-foreground">{item.timestamp}</span>
                  <span
                    className={`font-bold ml-auto ${
                      item.isCrit ? "text-emerald-400" : item.isFail ? "text-rose-400" : "text-primary"
                    }`}
                  >
                    = {item.total}
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
