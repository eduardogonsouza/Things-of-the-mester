import { useMemo } from "react";
import { Button } from "@/components/Button";
import { Fieldset } from "@/components/Fieldset";
import { useCreatures, useUpdateCreature } from "@/hooks/bestiaryQueries";
import { useCreateTokenItem } from "@/hooks/libraryQueries";
import { CREATURE_LIBRARY_KEY } from "@/stores/sync/accountLibrary";

export function OrphanSheets() {
  const creatures = useCreatures();
  const createToken = useCreateTokenItem();
  const update = useUpdateCreature();

  const orphans = useMemo(
    () =>
      (creatures.data ?? []).filter(
        (creature) => typeof creature.data?.[CREATURE_LIBRARY_KEY] !== "string",
      ),
    [creatures.data],
  );

  if (orphans.length === 0) return null;

  return (
    <Fieldset
      title="Fichas sem token"
      note="Estas fichas vieram do bestiário antigo. Crie o token de cada uma para tê-las aqui junto das outras."
    >
      <ul className="flex list-none flex-col p-0">
        {orphans.map((creature) => (
          <li
            key={creature.id}
            className="flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-850"
          >
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-veil-400"
            />
            <span className="min-w-0 flex-1 truncate text-sm text-ink-100">
              {creature.name}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={createToken.isPending}
              onClick={() =>
                createToken.mutate(
                  { name: creature.name, imageAssetId: creature.imageAssetId },
                  {
                    onSuccess: (item) => {
                      update.mutate({
                        id: creature.id,
                        data: { ...creature.data, [CREATURE_LIBRARY_KEY]: item.id },
                      });
                    },
                  },
                )
              }
            >
              Criar token
            </Button>
          </li>
        ))}
      </ul>
    </Fieldset>
  );
}
