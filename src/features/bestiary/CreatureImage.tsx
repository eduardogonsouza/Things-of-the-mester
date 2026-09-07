import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadAsset } from "../../api/assets";
import { useSignedAssetUrls } from "../../api/assetUrls";
import { ApiError } from "../../api/client";
import { UploadIcon } from "../campaigns/glyphs";

export function CreatureImage({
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
        className="self-start"
        onClick={() => input.current?.click()}
      >
        <UploadIcon size={14} />
        {busy ? "Enviando…" : url ? "Trocar imagem" : "Adicionar imagem"}
      </Button>
    </div>
  );
}
