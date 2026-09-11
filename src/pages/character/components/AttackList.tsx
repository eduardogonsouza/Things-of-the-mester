import { LuPlus, LuTrash2 } from "react-icons/lu";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Input } from "@/components/Input";
import { Textarea } from "@/components/Textarea";
import { MAX_ATTACKS, newAttack } from "@/helpers/bestiary/attacks";
import { parseDiceExpression, rollDice, type RollResult } from "@/helpers/dice";
import type { CharacterData } from "@/types/character";
import {
  EMPTY_NOTE,
  SECTION_HEADING,
  SECTION_TITLE,
} from "@/pages/character/components/sheetClasses";

type Attack = CharacterData["attacks"][number];

export interface AttackListProps {
  attacks: Attack[];
  disabled: boolean;
  onChange: (attacks: Attack[]) => void;
  onRoll: (result: RollResult) => void;
}

export function AttackList({
  attacks,
  disabled,
  onChange,
  onRoll,
}: AttackListProps) {
  function update(id: string, changes: Partial<Attack>) {
    onChange(
      attacks.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }

  return (
    <>
      <div className={SECTION_TITLE}>
        <h2 className={SECTION_HEADING}>Ataques</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || attacks.length >= MAX_ATTACKS}
          onClick={() => onChange([...attacks, newAttack()])}
        >
          <LuPlus /> Adicionar
        </Button>
      </div>
      {attacks.length === 0 && <p className={EMPTY_NOTE}>Nenhum ataque.</p>}
      {attacks.map((attack) => (
        <AttackCard
          key={attack.id}
          attack={attack}
          disabled={disabled}
          onChange={(changes) => update(attack.id, changes)}
          onRemove={() =>
            onChange(attacks.filter((item) => item.id !== attack.id))
          }
          onRoll={onRoll}
        />
      ))}
    </>
  );
}

function AttackCard({
  attack,
  disabled,
  onChange,
  onRemove,
  onRoll,
}: {
  attack: Attack;
  disabled: boolean;
  onChange: (changes: Partial<Attack>) => void;
  onRemove: () => void;
  onRoll: (result: RollResult) => void;
}) {
  const damage = parseDiceExpression(attack.damage);

  return (
    <article className="grid gap-3.5 border-t border-line py-4.5">
      <Field label="Ataque">
        <Input
          aria-label="Nome do ataque"
          value={attack.name}
          disabled={disabled}
          maxLength={120}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </Field>
      <div className="grid grid-cols-[80px_1fr] gap-3">
        <Field label="Bônus">
          <Input
            aria-label={`Bônus de ${attack.name}`}
            type="number"
            value={attack.bonus}
            disabled={disabled}
            onChange={(event) =>
              onChange({ bonus: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Dano">
          <Input
            aria-label={`Dano de ${attack.name}`}
            value={attack.damage}
            disabled={disabled}
            maxLength={120}
            onChange={(event) => onChange({ damage: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Notas">
        <Textarea
          aria-label={`Notas de ${attack.name}`}
          value={attack.notes}
          disabled={disabled}
          rows={2}
          maxLength={120}
          onChange={(event) => onChange({ notes: event.target.value })}
        />
      </Field>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            onRoll(
              rollDice({
                sides: 20,
                modifier: attack.bonus,
                label: attack.name,
              }),
            )
          }
        >
          Ataque
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!damage}
          onClick={() =>
            damage &&
            onRoll(rollDice({ ...damage, mode: "sum", label: attack.name }))
          }
        >
          Dano
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          className="ml-auto"
          disabled={disabled}
          aria-label={`Remover ${attack.name}`}
          onClick={onRemove}
        >
          <LuTrash2 />
        </Button>
      </div>
    </article>
  );
}
