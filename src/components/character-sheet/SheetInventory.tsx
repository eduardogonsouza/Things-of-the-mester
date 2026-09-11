import { Field } from "@/components/Field";
import { Input } from "@/components/Input";
import type { CharacterData, InventoryItem } from "@/types/character";
import { LuPlus, LuTrash2 } from "react-icons/lu";

const SOURCE_LABEL: Record<InventoryItem["source"]["kind"], string> = {
  catalog: "Catálogo",
  campaign: "Campanha",
  free: "Livre",
};

function newItem(index: number): InventoryItem {
  return {
    uid: `item-${Date.now()}-${index}`,
    source: { kind: "free" },
    name: "",
    slots: 1,
    quantity: 1,
    category: "",
    notes: "",
    equipped: false,
  };
}

export function SheetInventory({
  data,
  disabled,
  onChange,
  showSummary = true,
}: {
  data: CharacterData;
  disabled: boolean;
  onChange: (inventory: CharacterData["inventory"]) => void;
  showSummary?: boolean;
}) {
  const { inventory } = data;
  const usedSlots = inventory.items.reduce(
    (total, item) => total + item.slots * item.quantity,
    0,
  );

  function setItem(uid: string, partial: Partial<InventoryItem>) {
    onChange({
      ...inventory,
      items: inventory.items.map((item) =>
        item.uid === uid ? { ...item, ...partial } : item,
      ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {showSummary && <div className="grid max-w-2xl grid-cols-3 gap-3">
        <Field label="Crédito" htmlFor="inventory-credit">
          <Input
            id="inventory-credit"
            type="number"
            disabled={disabled}
            value={inventory.credit}
            onChange={(event) =>
              onChange({ ...inventory, credit: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Prestígio" htmlFor="inventory-prestige">
          <Input
            id="inventory-prestige"
            type="number"
            disabled={disabled}
            value={inventory.prestige}
            onChange={(event) =>
              onChange({ ...inventory, prestige: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Espaços">
          <p className="numeral flex h-9 items-center rounded-lg border border-line-soft px-3 text-sm text-ink-200">
            {usedSlots}
          </p>
        </Field>
      </div>}

      {inventory.items.length === 0 ? (
        <p className="text-sm text-ink-400">Nenhum item no inventário.</p>
      ) : (
        <>
          <div className="hidden items-center gap-2 px-3 sm:flex">
            <span className="eyebrow flex-1 text-ink-500">Item</span>
            <span className="eyebrow w-20 text-center text-ink-500">Qtd.</span>
            <span className="eyebrow w-20 text-center text-ink-500">Espaços</span>
            <span aria-hidden="true" className="w-7 shrink-0" />
          </div>

          <ul className="flex list-none flex-col gap-1.5 p-0">
            {inventory.items.map((item) => {
              const locked = disabled || item.source.kind !== "free";

              return (
                <li
                  key={item.uid}
                  className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-md border border-line-soft bg-ink-900 px-3 py-2 sm:flex-nowrap"
                >
                  <span className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-auto">
                    <Input
                      aria-label="Nome do item"
                      className="h-7 min-w-0 flex-1"
                      disabled={locked}
                      value={item.name}
                      placeholder="Nome do item"
                      onChange={(event) => setItem(item.uid, { name: event.target.value })}
                    />
                    {item.source.kind === "free" ? null : (
                      <span className="eyebrow shrink-0 text-ink-500">
                        {SOURCE_LABEL[item.source.kind]}
                      </span>
                    )}
                  </span>

                  <div className="flex basis-full items-center gap-2 sm:contents">
                    <label className="flex shrink-0 items-center gap-1.5">
                      <span className="eyebrow text-ink-400 sm:hidden">Qtd.</span>
                      <Input
                        type="number"
                        aria-label={`Quantidade de ${item.name || "item"}`}
                        className="h-7 w-16 text-center sm:w-20"
                        disabled={disabled}
                        value={item.quantity}
                        onChange={(event) =>
                          setItem(item.uid, { quantity: Number(event.target.value) })
                        }
                      />
                    </label>

                    <label className="flex shrink-0 items-center gap-1.5">
                      <span className="eyebrow text-ink-400 sm:hidden">Espaços</span>
                      <Input
                        type="number"
                        aria-label={`Espaços de ${item.name || "item"}`}
                        className="h-7 w-16 text-center sm:w-20"
                        disabled={locked}
                        value={item.slots}
                        onChange={(event) =>
                          setItem(item.uid, { slots: Number(event.target.value) })
                        }
                      />
                    </label>

                    <button
                      type="button"
                      aria-label={`Remover ${item.name || "item"}`}
                      disabled={disabled}
                      onClick={() =>
                        onChange({
                          ...inventory,
                          items: inventory.items.filter(
                            (entry) => entry.uid !== item.uid,
                          ),
                        })
                      }
                      className="ml-auto grid size-7 shrink-0 place-items-center rounded-sm text-ink-500 transition-colors hover:bg-white/[0.07] hover:text-alarm-400 disabled:pointer-events-none disabled:opacity-40 sm:ml-0"
                    >
                      <LuTrash2 size={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          onChange({
            ...inventory,
            items: [...inventory.items, newItem(inventory.items.length)],
          })
        }
        className="flex items-center justify-center gap-2 rounded-md border border-dashed border-line px-3 py-2 text-sm text-ink-400 transition-colors hover:border-line-strong hover:text-paper disabled:pointer-events-none disabled:opacity-40"
      >
        <LuPlus size={14} />
        Adicionar item
      </button>
    </div>
  );
}
