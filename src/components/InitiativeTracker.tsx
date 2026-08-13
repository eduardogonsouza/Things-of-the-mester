import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TokenEntity } from "../model";
import { ConditionTagList } from "./ConditionBadges";
import {
  CloseIcon,
  PlusIcon,
  TokenIcon,
  TrashIcon,
} from "./Icons";

export interface Combatant {
  id: string;
  tokenId?: string;
  name: string;
  score: number;
  hp?: { current: number; max: number };
  conditions?: string[];
  color?: string;
}

export function InitiativeTracker({
  tokens = [],
  onFocusToken,
  className,
}: {
  tokens?: TokenEntity[];
  onFocusToken?: (tokenId: string) => void;
  className?: string;
}) {
  const [combatants, setCombatants] = useState<Combatant[]>([]);
  const [round, setRound] = useState<number>(1);
  const [currentTurnIndex, setCurrentTurnIndex] = useState<number>(0);
  const [newCombatantName, setNewCombatantName] = useState("");
  const [newCombatantScore, setNewCombatantScore] = useState<number>(10);

  const importTokensFromScene = () => {
    const existingTokenIds = new Set(combatants.map((c) => c.tokenId).filter(Boolean));
    const newItems: Combatant[] = tokens
      .filter((t) => !existingTokenIds.has(t.id))
      .map((t) => ({
        id: `c-token-${t.id}`,
        tokenId: t.id,
        name: t.name || "Token",
        score: Math.floor(Math.random() * 20) + 1,
        conditions: t.conditions || [],
        hp: t.hp,
        color: t.color,
      }));

    const merged = [...combatants, ...newItems].sort((a, b) => b.score - a.score);
    setCombatants(merged);
    setCurrentTurnIndex(0);
  };

  const rollAllInitiative = () => {
    setCombatants((prev) =>
      prev
        .map((c) => ({
          ...c,
          score: Math.floor(Math.random() * 20) + 1,
        }))
        .sort((a, b) => b.score - a.score)
    );
    setCurrentTurnIndex(0);
  };

  const nextTurn = () => {
    if (combatants.length === 0) return;
    let nextIdx = currentTurnIndex + 1;
    if (nextIdx >= combatants.length) {
      nextIdx = 0;
      setRound((r) => r + 1);
    }
    setCurrentTurnIndex(nextIdx);
    const active = combatants[nextIdx];
    if (active?.tokenId && onFocusToken) {
      onFocusToken(active.tokenId);
    }
  };

  const prevTurn = () => {
    if (combatants.length === 0) return;
    let prevIdx = currentTurnIndex - 1;
    if (prevIdx < 0) {
      prevIdx = Math.max(0, combatants.length - 1);
      setRound((r) => Math.max(1, r - 1));
    }
    setCurrentTurnIndex(prevIdx);
    const active = combatants[prevIdx];
    if (active?.tokenId && onFocusToken) {
      onFocusToken(active.tokenId);
    }
  };

  const updateScore = (id: string, score: number) => {
    setCombatants((prev) =>
      prev.map((c) => (c.id === id ? { ...c, score } : c)).sort((a, b) => b.score - a.score)
    );
  };

  const removeCombatant = (id: string) => {
    setCombatants((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      if (currentTurnIndex >= filtered.length) {
        setCurrentTurnIndex(Math.max(0, filtered.length - 1));
      }
      return filtered;
    });
  };

  const addManualCombatant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCombatantName.trim()) return;
    const item: Combatant = {
      id: `manual-${Date.now()}`,
      name: newCombatantName.trim(),
      score: newCombatantScore,
    };
    const updated = [...combatants, item].sort((a, b) => b.score - a.score);
    setCombatants(updated);
    setNewCombatantName("");
    setNewCombatantScore(10);
  };

  const resetCombat = () => {
    setRound(1);
    setCurrentTurnIndex(0);
    setCombatants([]);
  };

  return (
    <div className={`initiative-panel ${className || ""}`}>
      <div className="initiative-header">
        <div>
          <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
            ORDEM DE COMBATE
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs font-bold text-foreground">
              Rodada {round}
            </span>
            {combatants.length > 0 && (
              <span className="text-[10px] text-muted-foreground">
                ({currentTurnIndex + 1}/{combatants.length})
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={prevTurn}
            disabled={combatants.length === 0}
            title="Turno anterior"
          >
            ◀ Anterior
          </Button>
          <Button
            type="button"
            variant="default"
            size="xs"
            onClick={nextTurn}
            disabled={combatants.length === 0}
            title="Próximo turno"
            className="font-bold bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Próximo ▶
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-3 py-2 bg-black/40 border-b border-border">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={importTokensFromScene}
          className="flex-1 text-[11px] gap-1"
          title="Importar tokens da cena para o combate"
        >
          <TokenIcon size={14} />
          Importar Tokens
        </Button>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={rollAllInitiative}
          disabled={combatants.length === 0}
          className="text-[11px]"
          title="Rolar d20 de iniciativa para todos"
        >
          🎲 Rolar Todos
        </Button>
        {combatants.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={resetCombat}
            title="Limpar combate"
            className="text-muted-foreground hover:text-rose-400"
          >
            <TrashIcon size={14} />
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 flex flex-col gap-1.5">
          {combatants.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-xs flex flex-col items-center gap-2">
              <span className="text-2xl">⚔️</span>
              <span>Nenhum combatente na lista.</span>
              <span className="text-[10px]">
                Importe os tokens da cena ou adicione manualmente abaixo.
              </span>
            </div>
          ) : (
            combatants.map((c, index) => {
              const isCurrentTurn = index === currentTurnIndex;
              return (
                <div
                  key={c.id}
                  className={`initiative-card ${isCurrentTurn ? "is-active-turn" : ""}`}
                  onClick={() => {
                    setCurrentTurnIndex(index);
                    if (c.tokenId && onFocusToken) {
                      onFocusToken(c.tokenId);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setCurrentTurnIndex(index);
                      if (c.tokenId && onFocusToken) {
                        onFocusToken(c.tokenId);
                      }
                    }
                  }}
                >
                  <Input
                    type="number"
                    value={c.score}
                    onChange={(e) => updateScore(c.id, parseInt(e.target.value, 10) || 0)}
                    onClick={(e) => e.stopPropagation()}
                    className="initiative-score-input"
                    title="Pontuação de iniciativa"
                  />

                  <div className="min-w-0 flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {c.name}
                      </span>
                      {isCurrentTurn && (
                        <span className="initiative-turn-badge">
                          Turno Ativo
                        </span>
                      )}
                    </div>

                    {c.hp && (
                      <div className="flex items-center gap-2 mt-0.5">
                        <div className="w-16 h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/10">
                          <div
                            className="h-full bg-emerald-400 rounded-full transition-all"
                            style={{
                              width: `${Math.max(0, Math.min(100, (c.hp.current / (c.hp.max || 1)) * 100))}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {c.hp.current}/{c.hp.max} HP
                        </span>
                      </div>
                    )}

                    {c.conditions && c.conditions.length > 0 && (
                      <ConditionTagList conditions={c.conditions} />
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCombatant(c.id);
                    }}
                    className="text-muted-foreground hover:text-rose-400 opacity-60 hover:opacity-100"
                    title="Remover combatente"
                  >
                    <CloseIcon size={12} />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <form onSubmit={addManualCombatant} className="flex items-center gap-1.5 p-2 bg-black/50 border-t border-border">
        <Input
          type="text"
          placeholder="Nome (ex: Goblin 1)"
          value={newCombatantName}
          onChange={(e) => setNewCombatantName(e.target.value)}
          className="h-7 text-xs flex-1"
        />
        <Input
          type="number"
          placeholder="Inic."
          value={newCombatantScore}
          onChange={(e) => setNewCombatantScore(parseInt(e.target.value, 10) || 0)}
          className="h-7 w-12 text-center text-xs"
        />
        <Button
          type="submit"
          variant="outline"
          size="icon-xs"
          disabled={!newCombatantName.trim()}
          title="Adicionar combatente manual"
        >
          <PlusIcon size={14} />
        </Button>
      </form>
    </div>
  );
}
