import { Field } from "@/components/Field";
import { Textarea } from "@/components/Textarea";
import { SheetInventory } from "@/components/character-sheet/SheetInventory";
import { SheetPowers } from "@/components/character-sheet/SheetPowers";
import type { RollResult } from "@/helpers/dice";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import { patenteForPrestige } from "@/helpers/ordem/rules";
import type { CharacterData, CharacterIdentity } from "@/types/character";
import { AttackList } from "@/pages/character/components/AttackList";
import { InventorySummary } from "@/pages/character/components/InventorySummary";
import type { ContentTab } from "@/pages/character/components/SheetTabs";
import { EMPTY_NOTE } from "@/pages/character/components/sheetClasses";

const PROSE: { key: keyof Omit<CharacterIdentity, "player">; label: string }[] =
  [
    { key: "appearance", label: "Aparência" },
    { key: "personality", label: "Personalidade" },
    { key: "background", label: "Histórico" },
    { key: "objective", label: "Objetivo" },
  ];

interface TabProps {
  data?: CharacterData;
  catalog: OrdemCatalog | null;
  disabled: boolean;
  carryingCapacity?: number | null;
  onPatch: (partial: Partial<CharacterData>) => void;
  onRoll: (result: RollResult) => void;
}

export function SheetTabContent({
  tab,
  ...props
}: TabProps & { tab: ContentTab }) {
  const { data, catalog, disabled, onPatch, onRoll } = props;
  switch (tab) {
    case "Combate":
      return (
        <AttackList
          attacks={data?.attacks ?? []}
          disabled={disabled}
          onChange={(attacks) => onPatch({ attacks })}
          onRoll={onRoll}
        />
      );
    case "Habilidades":
      return data && catalog ? (
        <SheetPowers
          data={data}
          catalog={catalog}
          disabled={disabled}
          onChange={(powers) => onPatch({ powers })}
        />
      ) : (
        <p className={EMPTY_NOTE}>Nenhuma habilidade.</p>
      );
    case "Inventário":
      return <InventoryTab {...props} />;
    case "Rituais":
      return <RitualList rituals={data?.rituals} />;
    case "Descrição":
      return <DescriptionFields {...props} />;
  }
}

function InventoryTab({
  data,
  catalog,
  disabled,
  carryingCapacity,
  onPatch,
}: TabProps) {
  const rank =
    data && catalog
      ? patenteForPrestige(catalog.patentes, data.inventory.prestige)
      : null;

  return (
    <>
      <InventorySummary
        data={data}
        rank={rank}
        capacity={carryingCapacity}
        disabled={disabled}
        onPrestigeChange={(prestige) =>
          data && onPatch({ inventory: { ...data.inventory, prestige } })
        }
      />
      {data ? (
        <SheetInventory
          data={data}
          disabled={disabled}
          showSummary={false}
          onChange={(inventory) => onPatch({ inventory })}
        />
      ) : (
        <p className={EMPTY_NOTE}>Nenhum item.</p>
      )}
    </>
  );
}

function RitualList({ rituals }: { rituals?: CharacterData["rituals"] }) {
  if (!rituals?.length) return <p className={EMPTY_NOTE}>Nenhum ritual.</p>;
  return (
    <ul className="grid list-none gap-3 p-0 text-[13px]">
      {rituals.map((ritual) => (
        <li key={ritual.id}>{ritual.label}</li>
      ))}
    </ul>
  );
}

function DescriptionFields({ data, disabled, onPatch }: TabProps) {
  return (
    <div className="grid gap-5">
      {PROSE.map((field) => (
        <Field key={field.key} label={field.label} htmlFor={`ps-${field.key}`}>
          <Textarea
            id={`ps-${field.key}`}
            rows={4}
            maxLength={4000}
            value={data?.identity[field.key] ?? ""}
            disabled={disabled}
            onChange={(event) =>
              data &&
              onPatch({
                identity: { ...data.identity, [field.key]: event.target.value },
              })
            }
          />
        </Field>
      ))}
    </div>
  );
}
