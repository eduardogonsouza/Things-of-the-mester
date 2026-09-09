import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Switch } from "@/components/Switch";
import { uploadAsset } from "@/api/assets";
import { useSignedAssetUrls } from "@/api/assetUrls";
import { ApiError } from "@/api/client";
import type { ObjectLibraryItem, TokenLibraryItem } from "@/types/api";
import { ColorInput } from "@/components/ColorInput";
import { Field } from "@/components/Field";
import { Fieldset } from "@/components/Fieldset";
import { NativeSelect } from "@/components/NativeSelect";
import { SwitchRow } from "@/components/SwitchRow";
import { useAutosave } from "@/hooks/useAutosave";
import { Page } from "@/components/AppShell";
import { TokenSheetSection } from "@/pages/library-item/components/TokenSheetSection";
import {
  TokenAppearanceFields,
  TokenImagePicker,
  TokenPreview,
  TokenVariants,
  useTokenImageUrl,
  type TokenDraft,
} from "@/pages/library-item/components/TokenAppearance";
import { ErrorState, ListSkeleton } from "@/components/states";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LuTrash2, LuUpload } from "react-icons/lu";
import {
  useDeleteLibraryItems,
  useObjectItem,
  useTokenItem,
  useUpdateObjectItem,
  useUpdateTokenItem,
} from "@/hooks/libraryQueries";

interface ObjectDraft {
  name: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultLayer: ObjectLibraryItem["defaultLayer"];
  lockAspectRatio: boolean;
  imageAssetId: string | null;
}

function AutosaveStatus({ saving }: { saving: boolean }) {
  return (
    <span className="eyebrow text-ink-500">
      {saving ? "Salvando…" : "Salvo automaticamente"}
    </span>
  );
}

function ImageField({
  assetId,
  onChange,
}: {
  assetId: string | null;
  onChange: (assetId: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const urls = useSignedAssetUrls([assetId]);
  const url = assetId ? urls.get(assetId) : undefined;

  async function handleFile(file: File) {
    setBusy(true);
    try {
      const asset = await uploadAsset(file, file.name);
      onChange(asset.id);
      toast.success("Imagem trocada.");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível enviar a imagem.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5 sm:col-span-2">
      <span className="text-xs font-medium text-ink-200">Imagem</span>
      <div className="grid h-40 w-full place-items-center overflow-hidden rounded-md border border-line-soft bg-ink-950">
        {url ? (
          <img src={url} alt="" className="size-full object-contain" />
        ) : (
          <span className="eyebrow text-ink-500">Sem imagem</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void handleFile(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="self-start"
      >
        <LuUpload size={14} />
        {busy ? "Enviando…" : url ? "Trocar imagem" : "Adicionar imagem"}
      </Button>
    </div>
  );
}

function TokenForm({ item }: { item: TokenLibraryItem }) {
  const update = useUpdateTokenItem();
  const [tab, setTab] = useState<"token" | "sheet">("token");
  const [draft, setDraft] = useState<TokenDraft>(() => toDraft(item));
  const loadedFor = useRef(item.id);

  useEffect(() => {
    if (loadedFor.current === item.id) return;
    loadedFor.current = item.id;
    setDraft(toDraft(item));
  }, [item]);

  const imageUrl = useTokenImageUrl(draft.imageAssetId);
  const dirty = Boolean(draft.name.trim()) && !sameDraft(draft, toDraft(item));

  useAutosave(draft, dirty, (value) =>
    update.mutate({ id: item.id, ...value, name: value.name.trim() }),
  );

  function set<K extends keyof TokenDraft>(key: K, value: TokenDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 rounded-lg border border-line-soft bg-ink-900 p-5 lg:sticky lg:top-6">
          <p className="eyebrow text-tally-400">Na mesa</p>
          <TokenPreview draft={draft} imageUrl={imageUrl} />
          <TokenImagePicker
            assetId={draft.imageAssetId}
            onChange={(assetId) => set("imageAssetId", assetId)}
            onClear={() => set("imageAssetId", null)}
          />
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Seções do token"
              className="flex gap-0.5 rounded-md border border-line-soft bg-ink-900 p-0.5"
            >
              {(
                [
                  ["token", "Token"],
                  ["sheet", "Ficha"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`eyebrow flex h-8 items-center rounded-sm px-4 transition-colors ${
                    tab === value ? "bg-ink-750 text-paper" : "text-ink-400 hover:text-paper"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "token" ? <AutosaveStatus saving={update.isPending} /> : null}
          </div>

          {tab === "token" ? (
            <>
              <Fieldset title="Identidade">
                <Field label="Nome" htmlFor="token-name" className="max-w-md">
                  <Input
                    id="token-name"
                    value={draft.name}
                    maxLength={160}
                    onChange={(event) => set("name", event.target.value)}
                  />
                </Field>
              </Fieldset>

              <Fieldset
                title="Aparência"
                note="Como o token nasce quando você o coloca numa mesa. As cópias já posicionadas não mudam."
              >
                <TokenAppearanceFields draft={draft} set={set} />
              </Fieldset>

              <Fieldset
                title="Variantes"
                note="Outras artes do mesmo token, para trocar sem sair da cena."
              >
                <TokenVariants
                  assetIds={draft.variantAssetIds}
                  onChange={(assetIds) => set("variantAssetIds", assetIds)}
                />
              </Fieldset>
            </>
          ) : (
            <TokenSheetSection
              itemId={item.id}
              itemName={item.name}
              imageAssetId={item.imageAssetId}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function toDraft(item: TokenLibraryItem): TokenDraft {
  return {
    name: item.name,
    color: item.color,
    frame: item.frame,
    opacity: item.opacity,
    defaultSize: item.defaultSize,
    rotation: item.rotation,
    mirrorX: item.mirrorX,
    mirrorY: item.mirrorY,
    showLabel: item.showLabel,
    imageAssetId: item.imageAssetId,
    variantAssetIds: item.variantAssetIds,
  };
}

function sameDraft(a: TokenDraft, b: TokenDraft): boolean {
  return (
    a.name === b.name &&
    a.color === b.color &&
    a.frame === b.frame &&
    a.opacity === b.opacity &&
    a.defaultSize === b.defaultSize &&
    a.rotation === b.rotation &&
    a.mirrorX === b.mirrorX &&
    a.mirrorY === b.mirrorY &&
    a.showLabel === b.showLabel &&
    a.imageAssetId === b.imageAssetId &&
    a.variantAssetIds.length === b.variantAssetIds.length &&
    a.variantAssetIds.every((id, index) => id === b.variantAssetIds[index])
  );
}

function toObjectDraft(item: ObjectLibraryItem): ObjectDraft {
  return {
    name: item.name,
    defaultWidth: item.defaultWidth,
    defaultHeight: item.defaultHeight,
    defaultLayer: item.defaultLayer,
    lockAspectRatio: item.lockAspectRatio,
    imageAssetId: item.imageAssetId,
  };
}

function sameObjectDraft(a: ObjectDraft, b: ObjectDraft): boolean {
  return (
    a.name === b.name &&
    a.defaultWidth === b.defaultWidth &&
    a.defaultHeight === b.defaultHeight &&
    a.defaultLayer === b.defaultLayer &&
    a.lockAspectRatio === b.lockAspectRatio &&
    a.imageAssetId === b.imageAssetId
  );
}

function ObjectForm({ item }: { item: ObjectLibraryItem }) {
  const update = useUpdateObjectItem();
  const [draft, setDraft] = useState<ObjectDraft>(() => toObjectDraft(item));
  const loadedFor = useRef(item.id);

  useEffect(() => {
    if (loadedFor.current === item.id) return;
    loadedFor.current = item.id;
    setDraft(toObjectDraft(item));
  }, [item]);

  const dirty =
    Boolean(draft.name.trim()) && !sameObjectDraft(draft, toObjectDraft(item));

  useAutosave(draft, dirty, (value) =>
    update.mutate({ id: item.id, ...value, name: value.name.trim() }),
  );

  function set<K extends keyof ObjectDraft>(key: K, value: ObjectDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex justify-end">
        <AutosaveStatus saving={update.isPending} />
      </div>

      <Fieldset title="Identidade">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="object-name" className="sm:col-span-2">
            <Input
              id="object-name"
              value={draft.name}
              maxLength={160}
              onChange={(event) => set("name", event.target.value)}
            />
          </Field>
          <ImageField
            assetId={draft.imageAssetId}
            onChange={(assetId) => set("imageAssetId", assetId)}
          />
        </div>
      </Fieldset>

      <Fieldset title="Dimensões padrão">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Largura" htmlFor="object-width">
            <Input
              id="object-width"
              type="number"
              min={12}
              max={1600}
              value={draft.defaultWidth}
              onChange={(event) => set("defaultWidth", Number(event.target.value))}
            />
          </Field>
          <Field label="Altura" htmlFor="object-height">
            <Input
              id="object-height"
              type="number"
              min={12}
              max={1600}
              value={draft.defaultHeight}
              onChange={(event) => set("defaultHeight", Number(event.target.value))}
            />
          </Field>
          <Field label="Camada" htmlFor="object-layer">
            <NativeSelect
              id="object-layer"
              value={draft.defaultLayer}
              onChange={(event) =>
                set("defaultLayer", event.target.value as ObjectDraft["defaultLayer"])
              }
            >
              <option value="below-tokens">Abaixo dos tokens</option>
              <option value="above-tokens">Acima dos tokens</option>
            </NativeSelect>
          </Field>
        </div>

        <SwitchRow label="Manter proporção ao redimensionar">
          <Switch
            checked={draft.lockAspectRatio}
            onCheckedChange={(checked) => set("lockAspectRatio", checked)}
          />
        </SwitchRow>
      </Fieldset>
    </div>
  );
}

export function LibraryItemPage() {
  const { kind: kindParam, id = "" } = useParams();
  const kind = kindParam === "objects" ? "object" : "token";
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  const tokenQuery = useTokenItem(id);
  const objectQuery = useObjectItem(id);
  const query = kind === "token" ? tokenQuery : objectQuery;
  const remove = useDeleteLibraryItems();

  const listPath = `/library/${kind === "token" ? "tokens" : "objects"}`;

  return (
    <Page
      title={query.data?.name ?? "Item"}
      description={
        kind === "token"
          ? "Aparência padrão e ficha deste token."
          : "Os padrões usados quando este objeto é colocado numa mesa."
      }
      breadcrumbs={[
        { label: "Biblioteca", to: listPath },
        { label: query.data?.name ?? "Item" },
      ]}
      actions={
        query.data ? (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <LuTrash2 size={14} />
            Excluir
          </Button>
        ) : null
      }
    >
      {query.isPending ? <ListSkeleton rows={3} /> : null}

      {query.isError ? (
        <ErrorState
          message={query.error instanceof Error ? query.error.message : "Erro desconhecido."}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {query.isSuccess && !query.data ? (
        <ErrorState message="Este item não existe mais ou foi removido." />
      ) : null}

      {kind === "token" && tokenQuery.data ? (
        <TokenForm item={tokenQuery.data} />
      ) : null}
      {kind === "object" && objectQuery.data ? <ObjectForm item={objectQuery.data} /> : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Excluir "${query.data?.name ?? ""}"?`}
        description="As mesas que já usam este item mantêm as cópias posicionadas. Esta ação não pode ser desfeita."
        onConfirm={() => {
          remove.mutate({ kind, ids: [id] });
          navigate(listPath, { replace: true });
        }}
      />
    </Page>
  );
}
