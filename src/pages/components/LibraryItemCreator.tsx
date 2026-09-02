import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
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
import { Switch } from "@/components/ui/switch";
import { uploadAsset } from "../../api/assets";
import { ApiError } from "../../api/client";
import { createObjectItem, createTokenItem } from "../../api/library";
import { ImageIcon, PlusIcon, TokenIcon } from "../../components/Icons";

const ACCEPTED_IMAGE = /^image\/(png|jpeg|webp|gif)$/i;

function validImages(files: File[]): File[] {
  return files.filter((file) => ACCEPTED_IMAGE.test(file.type));
}

export function LibraryItemCreator({
  kind,
  onCreated,
}: {
  kind: "token" | "object";
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [variantFiles, setVariantFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [color, setColor] = useState("#c9a227");
  const [frame, setFrame] = useState<"circle" | "square" | "none">("circle");
  const [opacity, setOpacity] = useState(100);
  const [size, setSize] = useState(64);
  const [rotation, setRotation] = useState(0);
  const [mirrorX, setMirrorX] = useState(false);
  const [mirrorY, setMirrorY] = useState(false);
  const [showLabel, setShowLabel] = useState(true);
  const [width, setWidth] = useState(120);
  const [height, setHeight] = useState(120);
  const [layer, setLayer] = useState<"below-tokens" | "above-tokens">("below-tokens");
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const nameRef = useRef<HTMLInputElement>(null);

  const previewUrl = useMemo(() => file ? URL.createObjectURL(file) : null, [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0] ?? null;
    if (chosen && !ACCEPTED_IMAGE.test(chosen.type)) {
      setError("Use uma imagem PNG, JPEG, WebP ou GIF.");
      event.target.value = "";
      return;
    }
    setError(null);
    setFile(chosen);
  }

  function handleVariants(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const accepted = validImages(selected).slice(0, 9);
    if (accepted.length !== selected.length) {
      setError("Use até 9 variantes em PNG, JPEG, WebP ou GIF.");
    } else {
      setError(null);
    }
    setVariantFiles(accepted);
  }

  function reset() {
    setName("");
    setFile(null);
    setVariantFiles([]);
    setColor("#c9a227");
    setFrame("circle");
    setOpacity(100);
    setSize(64);
    setRotation(0);
    setMirrorX(false);
    setMirrorY(false);
    setShowLabel(true);
    setWidth(120);
    setHeight(120);
    setLayer("below-tokens");
    setLockAspectRatio(true);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Dê um nome para identificar este item.");
      nameRef.current?.focus();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const imageAssetId = file ? (await uploadAsset(file, file.name)).id : null;
      if (kind === "token") {
        const variants = await Promise.all(
          variantFiles.map((variant) => uploadAsset(variant, variant.name)),
        );
        await createTokenItem({
          name: trimmed,
          color,
          frame,
          opacity: opacity / 100,
          defaultSize: size,
          rotation,
          mirrorX,
          mirrorY,
          showLabel,
          imageAssetId,
          variantAssetIds: variants.map((asset) => asset.id),
        });
      } else {
        await createObjectItem({
          name: trimmed,
          defaultWidth: width,
          defaultHeight: height,
          defaultLayer: layer,
          lockAspectRatio,
          imageAssetId,
        });
      }

      reset();
      setOpen(false);
      onCreated();
      toast.success(kind === "token" ? "Token adicionado." : "Objeto adicionado.");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Não foi possível adicionar o item.",
      );
    } finally {
      setBusy(false);
    }
  }

  const label = kind === "token" ? "Novo token" : "Novo objeto";
  const nameId = `newLibrary${kind}Name`;
  const fileId = `newLibrary${kind}Image`;

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) setError(null); }}>
      <DialogTrigger render={<Button type="button" className="library-create-dialog-trigger" />}>
        <PlusIcon size={17} />
        {label}
      </DialogTrigger>
      <DialogContent className="creation-dialog library-creation-dialog sm:max-w-2xl">
        <DialogHeader>
          <span className="creation-dialog-icon" aria-hidden="true">
            {kind === "token" ? <TokenIcon size={22} /> : <ImageIcon size={22} />}
          </span>
          <DialogTitle>{kind === "token" ? "Criar token" : "Criar objeto"}</DialogTitle>
          <DialogDescription>
            Configure como este item deve aparecer sempre que for usado em uma mesa.
          </DialogDescription>
        </DialogHeader>

        <form className="creation-form" onSubmit={handleSubmit}>
          <div className="creation-upload">
            <div className="creation-preview" aria-hidden="true">
              {previewUrl ? <img src={previewUrl} alt="" /> : kind === "token" ? <TokenIcon size={34} /> : <ImageIcon size={34} />}
            </div>
            <div className="creation-field">
              <Label htmlFor={fileId}>Imagem principal</Label>
              <Input id={fileId} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleFile} />
              <small>{file?.name ?? "Opcional · PNG, JPEG, WebP ou GIF"}</small>
            </div>
          </div>

          <div className="creation-field creation-field-wide">
            <Label htmlFor={nameId}>Nome</Label>
            <Input id={nameId} ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === "token" ? "Ex.: Investigador" : "Ex.: Porta de madeira"} maxLength={160} autoFocus />
          </div>

          {kind === "token" ? (
            <>
              <div className="creation-fields-grid">
                <div className="creation-field">
                  <Label htmlFor="token-color">Cor do marcador</Label>
                  <div className="creation-color-field">
                    <Input id="token-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} />
                    <code>{color.toUpperCase()}</code>
                  </div>
                </div>
                <div className="creation-field">
                  <Label htmlFor="token-frame">Moldura</Label>
                  <select id="token-frame" className="creation-select" value={frame} onChange={(event) => setFrame(event.target.value as typeof frame)}>
                    <option value="circle">Circular</option>
                    <option value="square">Quadrada</option>
                    <option value="none">Sem moldura</option>
                  </select>
                </div>
                <div className="creation-field">
                  <Label htmlFor="token-size">Tamanho padrão</Label>
                  <Input id="token-size" type="number" min={12} max={600} value={size} onChange={(event) => setSize(Number(event.target.value))} />
                </div>
                <div className="creation-field">
                  <Label htmlFor="token-rotation">Rotação</Label>
                  <Input id="token-rotation" type="number" min={0} max={359} value={rotation} onChange={(event) => setRotation(Number(event.target.value))} />
                </div>
                <div className="creation-field">
                  <Label htmlFor="token-opacity">Opacidade</Label>
                  <Input id="token-opacity" type="number" min={10} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} />
                </div>
                <div className="creation-field">
                  <Label htmlFor="token-variants">Variantes</Label>
                  <Input id="token-variants" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleVariants} />
                  <small>{variantFiles.length}/9 selecionadas</small>
                </div>
              </div>
              <div className="creation-switches">
                <label><Switch checked={showLabel} onCheckedChange={setShowLabel} /><span><b>Exibir nome</b><small>Mostra a etiqueta sob o token.</small></span></label>
                <label><Switch checked={mirrorX} onCheckedChange={setMirrorX} /><span><b>Espelhar horizontalmente</b><small>Inverte a imagem no eixo X.</small></span></label>
                <label><Switch checked={mirrorY} onCheckedChange={setMirrorY} /><span><b>Espelhar verticalmente</b><small>Inverte a imagem no eixo Y.</small></span></label>
              </div>
            </>
          ) : (
            <>
              <div className="creation-fields-grid">
                <div className="creation-field">
                  <Label htmlFor="object-width">Largura padrão</Label>
                  <Input id="object-width" type="number" min={12} max={1600} value={width} onChange={(event) => setWidth(Number(event.target.value))} />
                </div>
                <div className="creation-field">
                  <Label htmlFor="object-height">Altura padrão</Label>
                  <Input id="object-height" type="number" min={12} max={1600} value={height} onChange={(event) => setHeight(Number(event.target.value))} />
                </div>
                <div className="creation-field creation-field-wide">
                  <Label htmlFor="object-layer">Camada padrão</Label>
                  <select id="object-layer" className="creation-select" value={layer} onChange={(event) => setLayer(event.target.value as typeof layer)}>
                    <option value="below-tokens">Abaixo dos tokens</option>
                    <option value="above-tokens">Acima dos tokens</option>
                  </select>
                </div>
              </div>
              <div className="creation-switches">
                <label><Switch checked={lockAspectRatio} onCheckedChange={setLockAspectRatio} /><span><b>Manter proporção</b><small>Evita deformar a imagem ao redimensionar.</small></span></label>
              </div>
            </>
          )}

          {error ? <p className="field-error" role="alert">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={busy}>{busy ? "Salvando…" : kind === "token" ? "Criar token" : "Criar objeto"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
