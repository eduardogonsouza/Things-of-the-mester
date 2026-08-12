import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

/**
 * Grade de campanhas ou mesas.
 *
 * Campanha remota, campanha local, mesa remota e mesa local mudam apenas na
 * origem dos dados; a apresentacao e identica, entao vive aqui uma vez so.
 */
export interface EntityCardData {
  id: string;
  name: string;
  subtitle?: string | null;
  meta?: string | null;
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
  deleteDescription = "Esta acao nao pode ser desfeita.",
  extraActions,
}: EntityGridProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="truncate text-base">{item.name}</CardTitle>
              {item.subtitle ? (
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {item.subtitle}
                </p>
              ) : null}
            </CardHeader>

            <CardContent className="flex flex-wrap items-center gap-2">
              <Button size="sm" render={<Link to={linkTo(item.id)} />}>
                {openLabel}
              </Button>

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
                <span className="ml-auto text-xs text-muted-foreground">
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (busy || trimmed.length === 0) return;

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
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={placeholder}
        maxLength={120}
        className="w-56"
        aria-label={label}
      />
      <Button type="submit" disabled={busy || name.trim().length === 0}>
        {busy ? "Criando..." : label}
      </Button>
    </form>
  );
}

/** Data curta para o rodape dos cartoes. */
export function formatUpdatedAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
  });
}
