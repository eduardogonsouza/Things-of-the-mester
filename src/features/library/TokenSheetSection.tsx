import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Fieldset } from "../../components/primitives";
import { CreatureSheetEditor } from "../bestiary/CreatureSheetEditor";
import { useCreateCreature, useCreatures, useUpdateCreature } from "../bestiary/queries";
import { defaultSystemId } from "../bestiary/systems";
import { CREATURE_LIBRARY_KEY } from "../../sync/accountLibrary";
import { FlameIcon } from "../../components/Icons";

export function TokenSheetSection({
  itemId,
  itemName,
  imageAssetId,
}: {
  itemId: string;
  itemName: string;
  imageAssetId: string | null;
}) {
  const creatures = useCreatures();
  const create = useCreateCreature();
  const update = useUpdateCreature();

  const linked = useMemo(
    () =>
      (creatures.data ?? []).find(
        (creature) => creature.data?.[CREATURE_LIBRARY_KEY] === itemId,
      ) ?? null,
    [creatures.data, itemId],
  );

  if (linked) {
    return (
      <Fieldset
        title="Ficha"
        note="Atributos, perícias e ataques deste token. A imagem é a do token, escolhida ao lado."
      >
        <CreatureSheetEditor
          creatureId={linked.id}
          showName={false}
          ownerImageAssetId={imageAssetId ?? linked.imageAssetId}
        />
      </Fieldset>
    );
  }

  return (
    <Fieldset
      title="Ficha"
      note="Dê estatísticas a este token para poder consultá-lo e rolar dados durante a sessão."
    >
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={creatures.isPending || create.isPending}
          onClick={() =>
            create.mutate(
              {
                name: itemName || "Criatura",
                system: defaultSystemId,
                imageAssetId,
                data: { [CREATURE_LIBRARY_KEY]: itemId },
              },
              {
                onSuccess: (creature) => {
                  update.mutate({
                    id: creature.id,
                    data: { ...creature.data, [CREATURE_LIBRARY_KEY]: itemId },
                  });
                },
              },
            )
          }
        >
          <FlameIcon size={14} />
          {create.isPending ? "Criando…" : "Adicionar ficha"}
        </Button>
      </div>
    </Fieldset>
  );
}
