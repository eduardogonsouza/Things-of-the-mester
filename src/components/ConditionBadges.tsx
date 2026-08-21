import { useCallback } from "react";

export interface ConditionDef {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description: string;
}

export const RPG_CONDITIONS: readonly ConditionDef[] = [
  { id: "poisoned", name: "Envenenado", emoji: "🧪", color: "#4ecdc4", description: "Sofre dano contínuo ou desvantagem" },
  { id: "stunned", name: "Atordoado", emoji: "⚡", color: "#f7b731", description: "Incapaz de agir ou se mover" },
  { id: "bleeding", name: "Sangrando", emoji: "🩸", color: "#ff6b6b", description: "Perda gradual de vida" },
  { id: "blinded", name: "Cego", emoji: "👁️", color: "#7b8da8", description: "Falha automática em testes de visão" },
  { id: "charmed", name: "Encantado", emoji: "💖", color: "#ff9ff3", description: "Não pode atacar quem o encantou" },
  { id: "frightened", name: "Amedrontado", emoji: "😱", color: "#a55eea", description: "Desvantagem enquanto fonte do medo estiver visível" },
  { id: "paralyzed", name: "Paralisado", emoji: "❄️", color: "#54a0ff", description: "Completamente imóvel" },
  { id: "invisible", name: "Invisível", emoji: "👻", color: "#b8c1ff", description: "Impossível de ser visto sem magia" },
  { id: "burning", name: "Em Chamas", emoji: "🔥", color: "#ff7675", description: "Sofre dano de fogo no início do turno" },
  { id: "prone", name: "Caído", emoji: "🧎", color: "#e17055", description: "Movimento reduzido, ataques corpo a corpo têm vantagem" },
  { id: "blessed", name: "Abençoado", emoji: "✨", color: "#ffeaa7", description: "Bônus em testes e ataques" },
  { id: "cursed", name: "Amaldiçoado", emoji: "💀", color: "#2d3436", description: "Penalidade constante" },
];

export function ConditionPicker({
  selectedConditions = [],
  onChangeConditions,
  onToggle,
}: {
  selectedConditions?: string[];
  onChangeConditions?: (conditions: string[]) => void;
  onToggle?: (conditionId: string) => void;
}) {
  const toggleCondition = useCallback(
    (conditionId: string) => {
      if (onToggle) {
        onToggle(conditionId);
        return;
      }
      if (onChangeConditions) {
        const exists = selectedConditions.includes(conditionId);
        onChangeConditions(
          exists
            ? selectedConditions.filter((c) => c !== conditionId)
            : [...selectedConditions, conditionId]
        );
      }
    },
    [selectedConditions, onChangeConditions, onToggle]
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-foreground">Condições / Status</span>
        {selectedConditions.length > 0 && onChangeConditions && (
          <button
            type="button"
            className="text-[10px] text-muted-foreground hover:text-rose-400 transition-colors bg-transparent border-0 cursor-pointer p-0"
            onClick={() => onChangeConditions([])}
          >
            Limpar todas
          </button>
        )}
      </div>

      <div className="condition-picker">
        {RPG_CONDITIONS.map((cond) => {
          const isSelected = selectedConditions.includes(cond.id);
          return (
            <button
              key={cond.id}
              type="button"
              className={`condition-badge-item ${isSelected ? "is-selected animate-border-breathe" : ""}`}
              onClick={() => toggleCondition(cond.id)}
              title={`${cond.name}: ${cond.description}`}
            >
              <span className="text-base leading-none">{cond.emoji}</span>
              <span className="truncate w-full text-center">{cond.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ConditionBadgesList({
  conditions = [],
  onRemove,
}: {
  conditions?: string[];
  onRemove?: (conditionId: string) => void;
}) {
  if (!conditions || conditions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {conditions.map((id) => {
        const found = RPG_CONDITIONS.find((c) => c.id === id);
        if (!found) return null;
        return (
          <span key={id} className="token-condition-tag" title={found.description}>
            <span>{found.emoji}</span>
            <span>{found.name}</span>
            {onRemove && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(id);
                }}
                className="ml-1 opacity-70 hover:opacity-100 bg-transparent border-0 cursor-pointer p-0"
              >
                ×
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}

export const ConditionTagList = ConditionBadgesList;
