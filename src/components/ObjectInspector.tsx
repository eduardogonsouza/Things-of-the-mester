import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CloseIcon,
  DuplicateIcon,
  ImageIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";
import {
  clamp,
  type ObjectEntity,
  type ObjectLibraryItem,
  type TabletopDocument,
} from "../model";

interface ObjectInspectorProps {
  tabletop: TabletopDocument;
  object: ObjectEntity;
  definition: ObjectLibraryItem | null;
  onClose: () => void;
  onPatch: (
    objectId: string,
    patch: Partial<ObjectEntity>,
    recordHistory?: boolean,
  ) => void;
  onChooseImage: () => void;
  onDuplicate: () => void;
  onMoveBackward: () => void;
  onMoveForward: () => void;
  onDelete: () => void;
}

function PropertyToggle({
  checked,
  label,
  description,
  onChange,
}: {
  checked: boolean;
  label: string;
  description: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

export function ObjectInspector({
  tabletop,
  object,
  definition,
  onClose,
  onPatch,
  onChooseImage,
  onDuplicate,
  onMoveBackward,
  onMoveForward,
  onDelete,
}: ObjectInspectorProps) {
  return (
    <aside className="inspector" aria-label="Propriedades do objeto">
      <div className="inspector-header">
        <div>
          <span className="eyebrow">OBJETO SELECIONADO</span>
          <h2>{object.name}</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="icon-button subtle"
          aria-label="Fechar propriedades do objeto"
          onClick={onClose}
        >
          <CloseIcon size={18} />
        </Button>
      </div>

      <ScrollArea className="inspector-scroll">
        <section className="inspector-section token-visual-row">
          <Button
            type="button"
            variant="ghost"
            className="token-preview object-preview"
            onClick={onChooseImage}
            aria-label="Alterar imagem do objeto"
          >
            {definition?.imageDataUrl ? (
              <img src={definition.imageDataUrl} alt="" />
            ) : (
              <ImageIcon size={28} />
            )}
            <i>
              <UploadIcon size={14} />
            </i>
          </Button>
          <div>
            <strong>Aparência</strong>
            <p>PNG, JPEG ou WebP. A imagem é compartilhada pela biblioteca.</p>
          </div>
        </section>

        <section className="inspector-section">
          <Label className="field">
            <span>Nome da instância</span>
            <Input
              value={object.name}
              maxLength={48}
              onChange={(event) =>
                onPatch(object.id, { name: event.target.value }, false)
              }
            />
          </Label>

          <div className="coordinate-row object-size-row">
            <Label className="field">
              <span>Largura</span>
              <Input
                aria-label="Largura do objeto"
                type="number"
                min="12"
                max={tabletop.world.width}
                value={Math.round(object.width)}
                onChange={(event) => {
                  const width = clamp(
                    Number(event.target.value),
                    12,
                    tabletop.world.width,
                  );
                  const height = object.lockAspectRatio
                    ? clamp(
                        width * (object.height / object.width),
                        12,
                        tabletop.world.height,
                      )
                    : object.height;
                  onPatch(object.id, { width, height }, false);
                }}
              />
            </Label>
            <Label className="field">
              <span>Altura</span>
              <Input
                aria-label="Altura do objeto"
                type="number"
                min="12"
                max={tabletop.world.height}
                value={Math.round(object.height)}
                onChange={(event) => {
                  const height = clamp(
                    Number(event.target.value),
                    12,
                    tabletop.world.height,
                  );
                  const width = object.lockAspectRatio
                    ? clamp(
                        height * (object.width / object.height),
                        12,
                        tabletop.world.width,
                      )
                    : object.width;
                  onPatch(object.id, { width, height }, false);
                }}
              />
            </Label>
          </div>

          <Label className="range-field">
            <span>
              <b>Opacidade</b>
              <output>{Math.round(object.opacity * 100)}%</output>
            </span>
            <Slider
              min={0.1}
              max={1}
              step={0.05}
              value={object.opacity}
              onValueChange={(value) =>
                onPatch(
                  object.id,
                  { opacity: typeof value === "number" ? value : value[0] },
                  false,
                )
              }
            />
          </Label>

          <Label className="range-field">
            <span>
              <b>Rotação</b>
              <output>{Math.round(object.rotation)}°</output>
            </span>
            <Slider
              min={0}
              max={359}
              value={object.rotation}
              onValueChange={(value) =>
                onPatch(
                  object.id,
                  { rotation: typeof value === "number" ? value : value[0] },
                  false,
                )
              }
            />
          </Label>

          <div className="field">
            <span>Espelhamento</span>
            <div className="mirror-actions">
              <Button
                type="button"
                variant="outline"
                className={`property-button${object.mirrorX ? " is-active" : ""}`}
                aria-pressed={object.mirrorX}
                onClick={() =>
                  onPatch(object.id, { mirrorX: !object.mirrorX }, true)
                }
              >
                <b aria-hidden="true">↔</b>
                Horizontal
              </Button>
              <Button
                type="button"
                variant="outline"
                className={`property-button${object.mirrorY ? " is-active" : ""}`}
                aria-pressed={object.mirrorY}
                onClick={() =>
                  onPatch(object.id, { mirrorY: !object.mirrorY }, true)
                }
              >
                <b aria-hidden="true">↕</b>
                Vertical
              </Button>
            </div>
          </div>

          <div className="coordinate-row">
            <Label className="field">
              <span>X</span>
              <Input
                aria-label="X do objeto"
                type="number"
                min="0"
                max={tabletop.world.width}
                value={Math.round(object.x)}
                onChange={(event) =>
                  onPatch(
                    object.id,
                    {
                      x: clamp(
                        Number(event.target.value),
                        0,
                        tabletop.world.width,
                      ),
                    },
                    false,
                  )
                }
              />
            </Label>
            <Label className="field">
              <span>Y</span>
              <Input
                aria-label="Y do objeto"
                type="number"
                min="0"
                max={tabletop.world.height}
                value={Math.round(object.y)}
                onChange={(event) =>
                  onPatch(
                    object.id,
                    {
                      y: clamp(
                        Number(event.target.value),
                        0,
                        tabletop.world.height,
                      ),
                    },
                    false,
                  )
                }
              />
            </Label>
          </div>
        </section>

        <section className="inspector-section">
          <div className="field">
            <span>Camada</span>
            <ToggleGroup
              className="segmented"
              aria-label="Camada do objeto"
              value={[object.layer]}
              onValueChange={(value) => {
                const layer = value[0];
                if (layer === "below-tokens" || layer === "above-tokens") {
                  onPatch(object.id, { layer }, true);
                }
              }}
              variant="outline"
              spacing={0}
            >
              <ToggleGroupItem value="below-tokens">Abaixo</ToggleGroupItem>
              <ToggleGroupItem value="above-tokens">Acima</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="mirror-actions">
            <Button
              type="button"
              variant="outline"
              className="property-button"
              onClick={onMoveBackward}
            >
              Enviar para trás
            </Button>
            <Button
              type="button"
              variant="outline"
              className="property-button"
              onClick={onMoveForward}
            >
              Trazer para frente
            </Button>
          </div>
        </section>

        <section className="inspector-section compact">
          <PropertyToggle
            checked={object.lockAspectRatio}
            label="Manter proporção"
            description="Redimensiona sem deformar a imagem."
            onChange={(lockAspectRatio) =>
              onPatch(object.id, { lockAspectRatio }, true)
            }
          />
          <PropertyToggle
            checked={object.visible}
            label="Visível na apresentação"
            description="O mestre ainda vê objetos ocultos."
            onChange={(visible) => onPatch(object.id, { visible }, true)}
          />
          <PropertyToggle
            checked={object.locked}
            label="Travar posição"
            description="Evita movimentos acidentais."
            onChange={(locked) => onPatch(object.id, { locked }, true)}
          />
        </section>
      </ScrollArea>

      <div className="inspector-footer token-inspector-actions">
        <Button
          type="button"
          variant="outline"
          className="secondary-button"
          onClick={onDuplicate}
        >
          <DuplicateIcon size={17} />
          Duplicar
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="secondary-button danger"
          onClick={onDelete}
        >
          <TrashIcon size={17} />
          Excluir
        </Button>
      </div>
    </aside>
  );
}
