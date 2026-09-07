import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "../../../components/primitives";

export interface CampaignFormValue {
  name: string;
  description: string | null;
}

export function CampaignFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initial?: CampaignFormValue;
  onConfirm: (value: CampaignFormValue) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setDescription(initial?.description ?? "");
  }, [open, initial?.name, initial?.description]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onConfirm({
      name: trimmed,
      description: description.trim().length === 0 ? null : description.trim(),
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {mode === "create" ? "Nova campanha" : "Editar campanha"}
            </DialogTitle>
            <DialogDescription>
              Uma campanha guarda as mesas de uma mesma história.
            </DialogDescription>
          </DialogHeader>

          <div className="my-5 flex flex-col gap-4">
            <Field label="Nome" htmlFor="campaign-name">
              <Input
                id="campaign-name"
                value={name}
                autoFocus
                maxLength={120}
                placeholder="A Queda de Ordem"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

            <Field
              label="Descrição"
              htmlFor="campaign-description"
              hint="Opcional. Aparece na lista, para lembrar do que se trata."
            >
              <Textarea
                id="campaign-description"
                value={description}
                rows={3}
                maxLength={400}
                placeholder="Uma investigação paranormal em Curitiba, 1998."
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="tally" disabled={name.trim().length === 0}>
              {mode === "create" ? "Criar campanha" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
