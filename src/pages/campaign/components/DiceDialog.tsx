import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/Dialog";
import {
  EMPTY_QUICK_DICE_STATE,
  QuickDice,
  type QuickDiceState,
} from "@/pages/tabletop/components/QuickDice";

export function DiceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, setState] = useState<QuickDiceState>(EMPTY_QUICK_DICE_STATE);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rolar dados</DialogTitle>
          <DialogDescription>
            Rolagens feitas aqui ficam nesta janela e não aparecem para os jogadores.
          </DialogDescription>
        </DialogHeader>
        <QuickDice state={state} onStateChange={setState} />
      </DialogContent>
    </Dialog>
  );
}
