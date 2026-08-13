import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface EntityCardData {
  id: string;
  name: string;
  subtitle?: string | null;
  meta?: string | null;
  metaTitle?: string | null;
  /** Miniatura opcional; itens da biblioteca sem imagem caem no espaco vazio. */
  imageUrl?: string | null;
}

export interface EntityGridProps {
  items: EntityCardData[];
  linkTo: (id: string) => string;
  openLabel?: string;
  onDelete?: (id: string) => void;
  deleteTitle?: string;
  deleteDescription?: string;
  extraActions?: (item: EntityCardData) => ReactNode;
}

export function EntityGrid({
  items,
  linkTo,
  openLabel = "Abrir",
  onDelete,
  deleteTitle = "Excluir",
  deleteDescription = "Esta ação não pode ser desfeita.",
  extraActions,
}: EntityGridProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <Card className="h-full">
            <CardHeader>
              {item.imageUrl !== undefined ? (
                <div className="mb-3 flex aspect-video items-center justify-center overflow-hidden rounded-md border border-border/60 bg-muted/40">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Sem imagem
                    </span>
                  )}
                </div>
              ) : null}

              <CardTitle className="truncate text-base">{item.name}</CardTitle>
              {item.subtitle ? (
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {item.subtitle}
                </p>
              ) : null}
            </CardHeader>

            <CardContent className="flex flex-wrap items-center gap-2">
              <Link
                to={linkTo(item.id)}
                className={buttonVariants({ size: "sm" })}
              >
                {openLabel}
              </Link>

              {extraActions?.(item)}

              {onDelete ? (
                <AlertDialog>
                  <AlertDialogTrigger
                    render={<Button size="sm" variant="ghost" />}
                  >
                    Excluir
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        {deleteTitle} &ldquo;{item.name}&rdquo;?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {deleteDescription}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => onDelete(item.id)}
                      >
                        Excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}

              {item.meta ? (
                <span className="ml-auto text-xs text-muted-foreground" title={item.metaTitle ?? undefined}>
                  {item.meta}
                </span>
              ) : null}
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function CreateInline({
  label,
  placeholder,
  onCreate,
}: {
  label: string;
  placeholder: string;
  onCreate: (name: string) => Promise<void> | void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /**
   * O botao continua habilitado mesmo sem nome.
   *
   * Desabilitado, ele nao explica por que nao funciona: quem chega na tela
   * vazia ve um botao cinza e conclui que a funcao esta quebrada, em vez de
   * entender que falta digitar. Habilitado, o clique responde — leva o foco
   * ao campo e diz o que falta.
   */
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const trimmed = name.trim();
    if (trimmed.length === 0) {
      inputRef.current?.focus();
      toast.info(`Escreva um nome antes de usar "${label}".`);
      return;
    }

    setBusy(true);
    try {
      await onCreate(trimmed);
      setName("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="flex gap-2" onSubmit={handleSubmit}>
      <Input
        ref={inputRef}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={placeholder}
        maxLength={120}
        className="w-56"
        aria-label={label}
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Criando..." : label}
      </Button>
    </form>
  );
}

export function formatUpdatedAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Data indisponível";

  const diffDays = Math.round((parsed.getTime() - Date.now()) / 86_400_000);
  if (Math.abs(diffDays) <= 30) {
    return new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" }).format(diffDays, "day");
  }

  return parsed.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatUpdatedAtTitle(value: string): string | null {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" });
}
