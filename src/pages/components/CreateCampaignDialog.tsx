import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCampaign } from "../../api/campaigns";
import { ApiError } from "../../api/client";
import { FolderOpenIcon, PlusIcon } from "../../components/Icons";

export function CreateCampaignDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Dê um nome para identificar esta campanha.");
      nameRef.current?.focus();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await createCampaign({
        name: trimmedName,
        description: description.trim() || null,
      });
      setName("");
      setDescription("");
      setOpen(false);
      onCreated();
      toast.success("Campanha criada.");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Não foi possível criar a campanha.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) setError(null); }}>
      <DialogTrigger render={<Button type="button" />}>
        <PlusIcon size={17} />
        Nova campanha
      </DialogTrigger>
      <DialogContent className="creation-dialog sm:max-w-xl">
        <DialogHeader>
          <span className="creation-dialog-icon" aria-hidden="true"><FolderOpenIcon size={22} /></span>
          <DialogTitle>Criar campanha</DialogTitle>
          <DialogDescription>
            Organize uma história, seus jogadores e todas as mesas relacionadas.
          </DialogDescription>
        </DialogHeader>
        <form className="creation-form" onSubmit={handleSubmit}>
          <div className="creation-field">
            <Label htmlFor="campaign-name">Nome da campanha</Label>
            <Input
              id="campaign-name"
              ref={nameRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: A maldição de Strahd"
              maxLength={120}
              autoFocus
              aria-invalid={Boolean(error && !name.trim())}
            />
            <small>Será o nome exibido na sua lista de campanhas.</small>
          </div>
          <div className="creation-field">
            <Label htmlFor="campaign-description">Descrição</Label>
            <Textarea
              id="campaign-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contexto da aventura, sistema, grupo ou observações importantes…"
              maxLength={2000}
              rows={5}
            />
            <small>{description.length}/2000 caracteres</small>
          </div>
          {error ? <p className="field-error" role="alert">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Criando…" : "Criar campanha"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
