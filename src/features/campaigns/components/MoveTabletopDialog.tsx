import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, NativeSelect } from "../../../components/primitives";
import { ApiError } from "../../../api/client";
import { moveTabletop } from "../../../api/tabletops";
import { queryKeys } from "../../../api/queryKeys";
import type { Campaign, Tabletop } from "../../../api/types";

export interface MoveTabletopDialogProps {
  tabletop: Tabletop | null;
  campaigns: Campaign[];
  onOpenChange: (open: boolean) => void;
}

export function MoveTabletopDialog({
  tabletop,
  campaigns,
  onOpenChange,
}: MoveTabletopDialogProps) {
  const client = useQueryClient();
  const [target, setTarget] = useState("");

  useEffect(() => {
    if (tabletop) {
      const first = campaigns.find((campaign) => campaign.id !== tabletop.campaignId);
      setTarget(first?.id ?? "");
    }
  }, [tabletop, campaigns]);

  const move = useMutation({
    mutationFn: ({ id, campaignId }: { id: string; campaignId: string }) =>
      moveTabletop(id, campaignId),
    onSuccess: (_result, { campaignId }) => {
      if (tabletop) {
        void client.invalidateQueries({
          queryKey: queryKeys.campaigns.tabletops(tabletop.campaignId),
        });
      }
      void client.invalidateQueries({ queryKey: queryKeys.campaigns.tabletops(campaignId) });
      toast.success("Mesa movida.");
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível mover a mesa.",
      ),
  });

  const options = campaigns.filter((campaign) => campaign.id !== tabletop?.campaignId);

  return (
    <Dialog open={tabletop !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mover mesa</DialogTitle>
          <DialogDescription>
            {tabletop ? `"${tabletop.name}" passa a pertencer a outra campanha.` : ""}
          </DialogDescription>
        </DialogHeader>

        <Field label="Campanha de destino" htmlFor="move-target" className="my-5">
          <NativeSelect
            id="move-target"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          >
            {options.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.name}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!target || move.isPending}
            onClick={() => {
              if (!tabletop || !target) return;
              move.mutate({ id: tabletop.id, campaignId: target });
              onOpenChange(false);
            }}
          >
            Mover
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
