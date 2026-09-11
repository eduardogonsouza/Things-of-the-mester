import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Page } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LuTrash2 } from "react-icons/lu";
import { CreatureSheetEditor } from "@/components/CreatureSheetEditor";
import { useCreature, useDeleteCreatures } from "@/hooks/bestiaryQueries";
import { getSystem } from "@/helpers/bestiary/systems";

export function CreaturePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const creature = useCreature(id);
  const remove = useDeleteCreatures();
  const [confirming, setConfirming] = useState(false);

  const system = getSystem(creature.data?.system ?? "");
  const linkedItem = creature.data?.data?.libraryItemId;
  const backTo =
    typeof linkedItem === "string" && linkedItem
      ? `/library/tokens/${linkedItem}`
      : "/library/tokens";

  return (
    <Page
      title={creature.data?.name ?? "Criatura"}
      description={`Ficha no sistema ${system.name}.`}
      breadcrumbs={[
        { label: "Biblioteca", to: "/library/tokens" },
        { label: creature.data?.name ?? "Criatura" },
      ]}
      actions={
        <Button variant="outline" onClick={() => setConfirming(true)}>
          <LuTrash2 size={14} />
          Excluir ficha
        </Button>
      }
    >
      <CreatureSheetEditor creatureId={id} />

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Excluir a ficha de "${creature.data?.name ?? ""}"?`}
        description="A ficha some definitivamente. O token na biblioteca e os já posicionados nas mesas não são afetados."
        onConfirm={() => {
          remove.mutate([id]);
          navigate(backTo, { replace: true });
        }}
      />
    </Page>
  );
}
