import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Slider } from "@/components/Slider";
import { Switch } from "@/components/Switch";
import { uploadAsset } from "@/api/assets";
import { useSignedAssetUrls } from "@/api/assetUrls";
import { ApiError } from "@/api/client";
import type { TokenLibraryItem } from "@/types/api";
import { ColorInput } from "@/components/ColorInput";
import { Field } from "@/components/Field";
import { SwitchRow } from "@/components/SwitchRow";
import { TOKEN_COLORS } from "@/helpers/palette";
import { LuTrash2, LuUpload } from "react-icons/lu";

export interface TokenDraft {
  name: string;
  color: string;
  frame: TokenLibraryItem["frame"];
  opacity: number;
  defaultSize: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  showLabel: boolean;
  imageAssetId: string | null;
  variantAssetIds: string[];
}

export const MAX_TOKEN_VARIANTS = 9;

const FRAMES: Array<{ value: TokenDraft["frame"]; label: string }> = [
  { value: "circle", label: "Círculo" },
  { value: "square", label: "Quadrado" },
  { value: "none", label: "Sem moldura" },
];

const CELL_PX = 42;
const WORLD_CELL = 50;

export function TokenPreview({
  draft,
  imageUrl,
}: {
  draft: TokenDraft;
  imageUrl?: string;
}) {
  const cells = 4;
  const board = cells * CELL_PX;
  const size = Math.min(
    board - 8,
    Math.max(14, (draft.defaultSize / WORLD_CELL) * CELL_PX),
  );

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative grid place-items-center overflow-hidden rounded-lg border border-line-soft bg-ink-950"
        style={{
          width: board,
          height: board,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)",
          backgroundSize: `${CELL_PX}px ${CELL_PX}px`,
        }}
      >
        <span
          className="grid place-items-center overflow-hidden"
          style={{
            width: size,
            height: size,
            opacity: draft.opacity,
            borderRadius:
              draft.frame === "circle" ? "999px" : draft.frame === "square" ? 4 : 0,
            background: draft.frame === "none" ? "transparent" : draft.color,
            border:
              draft.frame === "none"
                ? "none"
                : "2px solid rgba(255,255,255,0.28)",
            transform: `rotate(${draft.rotation}deg) scaleX(${
              draft.mirrorX ? -1 : 1
            }) scaleY(${draft.mirrorY ? -1 : 1})`,
          }}
        >
          {imageUrl ? (
            <img src={imageUrl} alt="" className="size-full object-contain" />
          ) : (
            <span className="font-cond text-lg font-bold text-ink-950">
              {draft.name.trim().slice(0, 2).toUpperCase() || "T"}
            </span>
          )}
        </span>

        {draft.showLabel ? (
          <span
            className="absolute inset-x-1 truncate rounded-sm bg-ink-950/80 px-1 text-center text-micro text-ink-100"
            style={{ top: board / 2 + size / 2 + 4 }}
          >
            {draft.name || "Token"}
          </span>
        ) : null}
      </div>

      <p className="numeral text-micro text-ink-500">
        {Math.round(draft.defaultSize)} px ·{" "}
        {(draft.defaultSize / WORLD_CELL).toFixed(1).replace(".", ",")} quadros
      </p>
    </div>
  );
}

export function TokenImagePicker({
  assetId,
  onChange,
  onClear,
}: {
  assetId: string | null;
  onChange: (assetId: string) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    setBusy(true);
    try {
      const asset = await uploadAsset(file, file.name);
      onChange(asset.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível enviar a imagem.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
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
      >
        <LuUpload size={14} />
        {busy ? "Enviando…" : assetId ? "Trocar imagem" : "Escolher imagem"}
      </Button>
      {assetId ? (
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          <LuTrash2 size={13} />
          Remover
        </Button>
      ) : null}
    </div>
  );
}

export function TokenAppearanceFields({
  draft,
  set,
}: {
  draft: TokenDraft;
  set: <K extends keyof TokenDraft>(key: K, value: TokenDraft[K]) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Cor" htmlFor="token-color">
        <div className="flex flex-wrap items-center gap-1.5">
          {TOKEN_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Cor ${color}`}
              aria-pressed={draft.color.toLowerCase() === color.toLowerCase()}
              onClick={() => set("color", color)}
              className={`size-6 rounded-sm border transition-transform hover:scale-110 ${
                draft.color.toLowerCase() === color.toLowerCase()
                  ? "border-paper ring-2 ring-tally-500"
                  : "border-line-strong"
              }`}
              style={{ background: color }}
            />
          ))}
          <ColorInput
            id="token-color"
            aria-label="Cor personalizada"
            value={draft.color}
            className="ml-1 h-6 w-10"
            onChange={(event) => set("color", event.target.value)}
          />
        </div>
      </Field>

      <Field label="Moldura">
        <div
          role="group"
          className="flex gap-0.5 rounded-md border border-line-soft bg-ink-850 p-0.5"
        >
          {FRAMES.map((frame) => (
            <button
              key={frame.value}
              type="button"
              aria-pressed={draft.frame === frame.value}
              onClick={() => set("frame", frame.value)}
              className={`eyebrow flex-1 rounded-sm px-2 py-1.5 transition-colors ${
                draft.frame === frame.value
                  ? "bg-ink-700 text-paper"
                  : "text-ink-400 hover:text-paper"
              }`}
            >
              {frame.label}
            </button>
          ))}
        </div>
      </Field>

      <RangeField
        label="Tamanho"
        value={`${Math.round(draft.defaultSize)} px`}
        min={12}
        max={600}
        step={2}
        current={draft.defaultSize}
        onChange={(value) => set("defaultSize", value)}
      />

      <RangeField
        label="Rotação"
        value={`${Math.round(draft.rotation)}°`}
        min={0}
        max={359}
        step={1}
        current={draft.rotation}
        onChange={(value) => set("rotation", value)}
      />

      <RangeField
        label="Opacidade"
        value={`${Math.round(draft.opacity * 100)}%`}
        min={10}
        max={100}
        step={5}
        current={Math.round(draft.opacity * 100)}
        onChange={(value) => set("opacity", value / 100)}
      />

      <div className="flex flex-col gap-1.5">
        <SwitchRow label="Espelhar na horizontal">
          <Switch
            checked={draft.mirrorX}
            onCheckedChange={(checked) => set("mirrorX", checked)}
          />
        </SwitchRow>
        <SwitchRow label="Espelhar na vertical">
          <Switch
            checked={draft.mirrorY}
            onCheckedChange={(checked) => set("mirrorY", checked)}
          />
        </SwitchRow>
        <SwitchRow
          label="Mostrar o nome na mesa"
          hint="Aparece como etiqueta sob o token."
        >
          <Switch
            checked={draft.showLabel}
            onCheckedChange={(checked) => set("showLabel", checked)}
          />
        </SwitchRow>
      </div>
    </div>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  current,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  current: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="eyebrow text-ink-400">{label}</span>
        <span className="numeral text-micro text-ink-200">{value}</span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={current}
        aria-label={label}
        onValueChange={(next) =>
          onChange(typeof next === "number" ? next : (next[0] ?? min))
        }
      />
    </div>
  );
}

export function useTokenImageUrl(assetId: string | null): string | undefined {
  const urls = useSignedAssetUrls([assetId]);
  return assetId ? urls.get(assetId) : undefined;
}

export function TokenVariants({
  assetIds,
  onChange,
}: {
  assetIds: string[];
  onChange: (assetIds: string[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const urls = useSignedAssetUrls(assetIds);
  const room = MAX_TOKEN_VARIANTS - assetIds.length;

  async function handleFiles(files: File[]) {
    if (room <= 0) return;
    setBusy(true);
    try {
      const uploaded = await Promise.all(
        files.slice(0, room).map((file) => uploadAsset(file, file.name)),
      );
      onChange([...assetIds, ...uploaded.map((asset) => asset.id)]);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível enviar as variantes.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {assetIds.map((assetId, index) => {
          const url = urls.get(assetId);
          return (
            <div
              key={assetId}
              className="group relative size-16 overflow-hidden rounded-md border border-line-soft bg-ink-950"
            >
              {url ? (
                <img src={url} alt="" className="size-full object-contain" />
              ) : null}
              <span className="numeral absolute top-0.5 left-1 text-micro text-ink-400">
                {index + 1}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="absolute right-0.5 bottom-0.5 bg-ink-900/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Remover variante ${index + 1}`}
                onClick={() =>
                  onChange(assetIds.filter((entry) => entry !== assetId))
                }
              >
                <LuTrash2 size={12} />
              </Button>
            </div>
          );
        })}

        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          hidden
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (files.length > 0) void handleFiles(files);
          }}
        />
        <button
          type="button"
          disabled={busy || room <= 0}
          onClick={() => input.current?.click()}
          className="grid size-16 place-items-center rounded-md border border-dashed border-line-strong text-ink-500 transition-colors hover:border-tally-line hover:text-tally-400 disabled:opacity-40"
          aria-label="Adicionar variantes"
        >
          <LuUpload size={16} />
        </button>
      </div>

      <p className="text-xs text-ink-500">
        {room > 0
          ? `Trocas rápidas da arte deste token durante a sessão. Você pode enviar mais ${room}.`
          : "Limite de 9 variantes atingido."}
      </p>
    </div>
  );
}
