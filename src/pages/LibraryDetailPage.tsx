import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { signAssets } from "../api/assets";
import { ApiError } from "../api/client";
import {
  listObjectItems,
  listTokenItems,
  updateObjectItem,
  updateTokenItem,
} from "../api/library";
import type { ObjectLibraryItem, TokenLibraryItem } from "../api/types";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";

const frameLabels = { circle: "Circular", square: "Quadrada", none: "Sem moldura" } as const;
const layerLabels = { "below-tokens": "Abaixo dos tokens", "above-tokens": "Acima dos tokens" } as const;

export function LibraryDetailPage() {
  const { type = "", id = "" } = useParams();
  const navigate = useNavigate();
  const kind = type === "token" ? "token" : type === "object" ? "object" : null;

  const load = useCallback(async () => {
    if (!kind) throw new Error("Tipo de item inválido.");
    const items = kind === "token" ? await listTokenItems() : await listObjectItems();
    const item = items.find((entry) => entry.id === id) ?? null;
    if (!item) throw new Error("Este item não existe mais ou foi removido.");
    return item;
  }, [id, kind]);
  const item = useAsyncData<TokenLibraryItem | ObjectLibraryItem>(load, [id, kind]);
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (item.data) setName(item.data.name);
  }, [item.data]);

  useEffect(() => {
    const assetId = item.data?.imageAssetId;
    if (!assetId) {
      setPreviewUrl(null);
      return;
    }
    let active = true;
    void signAssets([assetId]).then(({ assets }) => {
      if (active) setPreviewUrl(assets[0]?.url ?? null);
    });
    return () => { active = false; };
  }, [item.data?.imageAssetId]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFieldError("Informe um nome para identificar o item.");
      return;
    }
    if (!kind || !item.data || busy) return;
    setFieldError(null);
    setBusy(true);
    try {
      if (kind === "token") await updateTokenItem(id, { name: trimmed });
      else await updateObjectItem(id, { name: trimmed });
      item.reload();
      toast.success("Item atualizado.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Não foi possível salvar o item.");
    } finally {
      setBusy(false);
    }
  }

  const data = item.data;
  return (
    <PageShell
      title={data?.name ?? "Detalhes do item"}
      description="Edite os padrões usados quando este item é adicionado a uma mesa."
      breadcrumbs={[
        { label: "Biblioteca", to: "/library" },
        { label: data?.name ?? "Item" },
      ]}
      actions={<Link to="/library" className={buttonVariants({ variant: "outline" })}>Voltar à biblioteca</Link>}
    >
      <StateMessage loading={item.loading} error={item.error} onRetry={item.reload} />
      {data && kind ? (
        <div className="library-detail-grid">
          <Card>
            <CardHeader>
              <CardTitle>Identidade e imagem</CardTitle>
              <CardDescription>A imagem atual permanece privada na sua conta.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="library-detail-preview">
                {previewUrl ? <img src={previewUrl} alt={`Imagem de ${data.name}`} /> : <span>Sem imagem</span>}
              </div>
              <form className="library-detail-form" onSubmit={save} noValidate>
                <div>
                  <Label htmlFor="libraryItemName">Nome</Label>
                  <Input
                    id="libraryItemName"
                    value={name}
                    maxLength={160}
                    aria-invalid={fieldError ? true : undefined}
                    aria-describedby={fieldError ? "libraryItemNameError" : undefined}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (fieldError) setFieldError(null);
                    }}
                  />
                  {fieldError ? <p id="libraryItemNameError" className="field-error">{fieldError}</p> : null}
                </div>
                <Button type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar alterações"}</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Padrões</CardTitle>
              <CardDescription>Valores aplicados a novas cópias; instâncias existentes não são alteradas.</CardDescription>
            </CardHeader>
            <CardContent className="library-defaults">
              {kind === "token" ? (
                <>
                  <p><span>Moldura</span><strong>{frameLabels[(data as TokenLibraryItem).frame]}</strong></p>
                  <p><span>Tamanho</span><strong>{Math.round((data as TokenLibraryItem).defaultSize)} px</strong></p>
                  <p><span>Opacidade</span><strong>{Math.round((data as TokenLibraryItem).opacity * 100)}%</strong></p>
                  <p><span>Rótulo</span><strong>{(data as TokenLibraryItem).showLabel ? "Visível" : "Oculto"}</strong></p>
                </>
              ) : (
                <>
                  <p><span>Dimensões</span><strong>{Math.round((data as ObjectLibraryItem).defaultWidth)} × {Math.round((data as ObjectLibraryItem).defaultHeight)}</strong></p>
                  <p><span>Camada</span><strong>{layerLabels[(data as ObjectLibraryItem).defaultLayer]}</strong></p>
                  <div className="library-default-switch">
                    <span>Manter proporção</span>
                    <Switch checked={(data as ObjectLibraryItem).lockAspectRatio} disabled aria-label="Manter proporção" />
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="library-usage-card">
            <CardHeader>
              <CardTitle>Uso nas mesas</CardTitle>
              <CardDescription>As mesas mantêm cópias independentes do item para não perder trabalho.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-text-secondary">A API atual não expõe a lista de referências. Excluir o item não remove as cópias já posicionadas.</p>
            </CardContent>
          </Card>
        </div>
      ) : null}
      {!kind ? <Button onClick={() => navigate("/library", { replace: true })}>Voltar à biblioteca</Button> : null}
    </PageShell>
  );
}
