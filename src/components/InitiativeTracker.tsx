import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  createEmptyInitiative,
  type InitiativeItem,
  type InitiativeState,
  type TokenEntity,
} from "../model";
import { ConditionTagList } from "./ConditionBadges";
import {
  CloseIcon,
  FlameIcon,
  PlusIcon,
  ShieldIcon,
  TokenIcon,
  TrashIcon,
} from "./Icons";

export type Combatant = InitiativeItem;

export function InitiativeTracker({
  tokens = [],
  onFocusToken,
  state,
  onStateChange,
  selectedTokenIds,
  onApplyHealthDelta,
  className,
}: {
  tokens?: TokenEntity[];
  onFocusToken?: (tokenId: string) => void;
  state: InitiativeState;
  onStateChange: React.Dispatch<React.SetStateAction<InitiativeState>>;
  selectedTokenIds?: string[];
  onApplyHealthDelta?: (
    targets: Array<{ combatantId?: string; tokenId?: string }>,
    delta: number,
  ) => void;
  className?: string;
}) {
  const { combatants, round, currentTurnIndex } = state;
  const [newCombatantName, setNewCombatantName] = useState("");
  const [newCombatantScore, setNewCombatantScore] = useState<number>(10);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [batchAmount, setBatchAmount] = useState<number>(5);

  const canvasSelectionKey = (selectedTokenIds ?? []).join(",");
  const previousCanvasKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (previousCanvasKeyRef.current === canvasSelectionKey) return;
    previousCanvasKeyRef.current = canvasSelectionKey;
    if (canvasSelectionKey === "") return;
    const selected = new Set(canvasSelectionKey.split(","));
    setBatchIds(
      combatants
        .filter(
          (combatant) =>
            combatant.hp &&
            combatant.tokenId !== undefined &&
            selected.has(combatant.tokenId),
        )
        .map((combatant) => combatant.id),
    );
  }, [canvasSelectionKey, combatants]);

  const batchTargets = useMemo(
    () =>
      combatants.filter(
        (combatant) => Boolean(combatant.hp) && batchIds.includes(combatant.id),
      ),
    [batchIds, combatants],
  );

  const applyBatch = (sign: 1 | -1) => {
    if (!onApplyHealthDelta || batchTargets.length === 0) return;
    const amount = Math.abs(Math.round(batchAmount));
    if (!Number.isFinite(amount) || amount === 0) return;
    onApplyHealthDelta(
      batchTargets.map((combatant) => ({
        combatantId: combatant.id,
        tokenId: combatant.tokenId,
      })),
      amount * sign,
    );
  };

  const toggleBatchTarget = (id: string) => {
    setBatchIds((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id],
    );
  };

  const importTokensFromScene = () => {
    onStateChange((prev) => {
      const existingTokenIds = new Set(
        prev.combatants.map((c) => c.tokenId).filter(Boolean),
      );
      const newItems: Combatant[] = tokens
        .filter((t) => !existingTokenIds.has(t.id))
        .map((t) => ({
          id: `c-token-${t.id}`,
          tokenId: t.id,
          name: t.name || "Token",
          score: 10,
          conditions: t.conditions || [],
          hp: t.hp,
          color: t.color,
        }));

      return {
        ...prev,
        combatants: [...prev.combatants, ...newItems].sort(
          (a, b) => b.score - a.score,
        ),
        currentTurnIndex: 0,
      };
    });
  };

  const nextTurn = () => {
    if (combatants.length === 0) return;
    const wrapped = currentTurnIndex + 1 >= combatants.length;
    const nextIdx = wrapped ? 0 : currentTurnIndex + 1;
    onStateChange((prev) => ({
      ...prev,
      round: wrapped ? prev.round + 1 : prev.round,
      currentTurnIndex: nextIdx,
    }));
    const active = combatants[nextIdx];
    if (active?.tokenId && onFocusToken) {
      onFocusToken(active.tokenId);
    }
  };

  const prevTurn = () => {
    if (combatants.length === 0) return;
    const wrapped = currentTurnIndex - 1 < 0;
    const prevIdx = wrapped
      ? Math.max(0, combatants.length - 1)
      : currentTurnIndex - 1;
    onStateChange((prev) => ({
      ...prev,
      round: wrapped ? Math.max(1, prev.round - 1) : prev.round,
      currentTurnIndex: prevIdx,
    }));
    const active = combatants[prevIdx];
    if (active?.tokenId && onFocusToken) {
      onFocusToken(active.tokenId);
    }
  };

  const updateScore = (id: string, score: number) => {
    onStateChange((prev) => ({
      ...prev,
      combatants: prev.combatants
        .map((c) => (c.id === id ? { ...c, score } : c))
        .sort((a, b) => b.score - a.score),
    }));
  };

  const removeCombatant = (id: string) => {
    onStateChange((prev) => {
      const filtered = prev.combatants.filter((c) => c.id !== id);
      return {
        ...prev,
        combatants: filtered,
        currentTurnIndex:
          prev.currentTurnIndex >= filtered.length
            ? Math.max(0, filtered.length - 1)
            : prev.currentTurnIndex,
      };
    });
  };

  const addManualCombatant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCombatantName.trim()) return;
    const name = newCombatantName.trim();
    const score = newCombatantScore;
    onStateChange((prev) => ({
      ...prev,
      combatants: [
        ...prev.combatants,
        { id: `manual-${Date.now()}`, name, score },
      ].sort((a, b) => b.score - a.score),
    }));
    setNewCombatantName("");
    setNewCombatantScore(10);
  };

  const resetCombat = () => {
    onStateChange(() => createEmptyInitiative());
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

      {onApplyHealthDelta && combatants.some((combatant) => combatant.hp) ? (
        <div className="initiative-batch">
          <div className="initiative-batch-head">
            <span>Dano e cura em lote</span>
            <span className="initiative-batch-count">
              {batchTargets.length === 0
                ? "nenhum alvo"
                : `${batchTargets.length} ${
                    batchTargets.length === 1 ? "alvo" : "alvos"
                  }`}
            </span>
          </div>
          <div className="initiative-batch-actions">
            <Input
              type="number"
              min="1"
              max="9999"
              value={batchAmount}
              onChange={(e) =>
                setBatchAmount(Math.abs(parseInt(e.target.value, 10) || 0))
              }
              className="h-7 w-14 text-center text-xs"
              aria-label="Quantidade de dano ou cura"
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={batchTargets.length === 0}
              onClick={() => applyBatch(-1)}
              className="flex-1 gap-1 text-[11px] text-rose-300 hover:text-rose-200"
              title="Aplicar dano aos alvos marcados"
            >
              <FlameIcon size={13} />
              Dano
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={batchTargets.length === 0}
              onClick={() => applyBatch(1)}
              className="flex-1 gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
              title="Aplicar cura aos alvos marcados"
            >
              <ShieldIcon size={13} />
              Cura
            </Button>
            {batchIds.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setBatchIds([])}
                title="Desmarcar todos"
                className="text-muted-foreground"
              >
                <CloseIcon size={12} />
              </Button>
            )}
          </div>
          <p className="initiative-batch-hint">
            Marque os combatentes abaixo. Selecionar tokens na mesa marca os
            correspondentes aqui; a partir daí a lista manda.
          </p>
        </div>
      ) : null}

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
                  className={`initiative-card${
                    onApplyHealthDelta && c.hp ? " has-batch" : ""
                  }${isCurrentTurn ? " is-active-turn" : ""}`}
                  onClick={() => {
                    onStateChange((prev) => ({
                      ...prev,
                      currentTurnIndex: index,
                    }));
                    if (c.tokenId && onFocusToken) {
                      onFocusToken(c.tokenId);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onStateChange((prev) => ({
                      ...prev,
                      currentTurnIndex: index,
                    }));
                      if (c.tokenId && onFocusToken) {
                        onFocusToken(c.tokenId);
                      }
                    }
                  }}
                >
                  {onApplyHealthDelta && c.hp ? (
                    <input
                      type="checkbox"
                      className="initiative-batch-check"
                      checked={batchIds.includes(c.id)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={() => toggleBatchTarget(c.id)}
                      aria-label={`Incluir ${c.name} no lote`}
                      title="Incluir no dano/cura em lote"
                    />
                  ) : null}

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
