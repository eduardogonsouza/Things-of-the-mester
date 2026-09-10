import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/Input";
import { Switch } from "@/components/Switch";
import { Textarea } from "@/components/Textarea";
import { Field } from "@/components/Field";
import { Fieldset } from "@/components/Fieldset";
import { NativeSelect } from "@/components/NativeSelect";
import { useAutosave } from "@/hooks/useAutosave";
import { ErrorState, ListSkeleton } from "@/components/states";
import { CreatureImage } from "@/components/creature-sheet/CreatureImage";
import { OrdemSheet } from "@/components/creature-sheet/OrdemSheet";
import { RESOURCE_MODE_KEY, readResourceMode } from "@/helpers/bestiary/resources";
import { useCreature, useUpdateCreature } from "@/hooks/bestiaryQueries";
import { getSystem, systems, type FieldSpec } from "@/helpers/bestiary/systems";

interface SheetDraft {
  name: string;
  system: string;
  imageAssetId: string | null;
  data: Record<string, unknown>;
  notes: string | null;
}

function stableSignature(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableSignature).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries
      .map(([key, entry]) => `${key}:${stableSignature(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function SpecField({
  spec,
  value,
  onChange,
}: {
  spec: FieldSpec;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const id = `field-${spec.key}`;
  const text = value === undefined || value === null ? "" : String(value);

  return (
    <Field
      label={spec.label}
      htmlFor={id}
      hint={spec.hint}
      className={spec.wide ? "sm:col-span-2" : undefined}
    >
      {spec.kind === "textarea" ? (
        <Textarea
          id={id}
          rows={5}
          value={text}
          maxLength={4000}
          placeholder={spec.placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : spec.kind === "select" ? (
        <NativeSelect
          id={id}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        >
          {spec.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      ) : (
        <Input
          id={id}
          type={spec.kind === "number" ? "number" : "text"}
          value={text}
          min={spec.min}
          max={spec.max}
          maxLength={spec.kind === "text" ? 200 : undefined}
          placeholder={spec.placeholder}
          onChange={(event) =>
            onChange(
              spec.kind === "number"
                ? event.target.value === ""
                  ? ""
                  : Number(event.target.value)
                : event.target.value,
            )
          }
        />
      )}
    </Field>
  );
}

export function CreatureSheetEditor({
  creatureId,
  showName = true,
  ownerImageAssetId,
}: {
  creatureId: string;
  showName?: boolean;
  ownerImageAssetId?: string | null;
}) {
  const creature = useCreature(creatureId);
  const update = useUpdateCreature();

  const [name, setName] = useState("");
  const [systemId, setSystemId] = useState("");
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [notes, setNotes] = useState("");
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!creature.data || loadedFor.current === creature.data.id) return;
    loadedFor.current = creature.data.id;
    setName(creature.data.name);
    setSystemId(creature.data.system);
    setImageAssetId(creature.data.imageAssetId);
    setData(creature.data.data);
    setNotes(creature.data.notes ?? "");
  }, [creature.data]);

  const imageBelongsToOwner = ownerImageAssetId !== undefined;
  const shownImageAssetId = imageBelongsToOwner ? ownerImageAssetId : imageAssetId;
  const system = getSystem(systemId);

  const draft = useMemo<SheetDraft>(
    () => ({
      name: name.trim(),
      system: systemId,
      imageAssetId: shownImageAssetId,
      data,
      notes: notes.trim().length === 0 ? null : notes,
    }),
    [name, systemId, shownImageAssetId, data, notes],
  );

  const saved = creature.data;
  const dirty =
    draft.name.length > 0 &&
    saved !== undefined &&
    stableSignature(draft) !==
      stableSignature({
        name: saved.name,
        system: saved.system,
        imageAssetId: saved.imageAssetId,
        data: saved.data,
        notes: saved.notes ?? null,
      });

  useAutosave(draft, dirty, (value) => update.mutate({ id: creatureId, ...value }));

  function setField(key: string, value: unknown) {
    setData((current) => ({ ...current, [key]: value }));
  }

  if (creature.isPending) return <ListSkeleton rows={4} />;

  if (creature.isError) {
    return (
      <ErrorState
        message={
          creature.error instanceof Error
            ? creature.error.message
            : "Erro desconhecido."
        }
        onRetry={() => void creature.refetch()}
      />
    );
  }

  const status = (
    <span className="eyebrow text-ink-400">
      {update.isPending ? "Salvando…" : "Salvo automaticamente"}
    </span>
  );

  if (systemId === "ordem-paranormal") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {showName ? (
            <Input
              value={name}
              maxLength={160}
              aria-label="Nome da criatura"
              placeholder="Nome da criatura"
              className="max-w-80"
              onChange={(event) => setName(event.target.value)}
            />
          ) : null}
          <NativeSelect
            value={systemId}
            aria-label="Sistema"
            className="w-auto min-w-48"
            onChange={(event) => setSystemId(event.target.value)}
          >
            {systems.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </NativeSelect>

          <label
            className="flex items-center gap-3 rounded-md border border-line-soft bg-ink-850 px-3.5 py-2 text-xs text-ink-100"
            title="Ativo: a ficha usa PD. Desativado: usa PE e Sanidade."
          >
            Sobrevivendo ao Horror
            <Switch
              checked={readResourceMode(data) === "pd"}
              aria-label="Sobrevivendo ao Horror"
              onCheckedChange={(checked) =>
                setField(RESOURCE_MODE_KEY, checked ? "pd" : "pe-san")
              }
            />
          </label>

          <span className="ml-auto">{status}</span>
        </div>

        <OrdemSheet
          data={data}
          notes={notes}
          imageAssetId={shownImageAssetId}
          onField={setField}
          onNotes={setNotes}
          onImage={imageBelongsToOwner ? undefined : setImageAssetId}
        />
      </div>
    );
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex justify-end">{status}</div>

      <Fieldset title="Identidade">
        <div className="grid gap-4 sm:grid-cols-2">
          {showName ? (
            <Field label="Nome" htmlFor="creature-name">
              <Input
                id="creature-name"
                value={name}
                maxLength={160}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          ) : null}

          <Field label="Sistema" htmlFor="creature-system">
            <NativeSelect
              id="creature-system"
              value={systemId}
              onChange={(event) => setSystemId(event.target.value)}
            >
              {systems.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </NativeSelect>
          </Field>

          {imageBelongsToOwner ? null : (
            <CreatureImage assetId={imageAssetId} onChange={setImageAssetId} />
          )}
        </div>
      </Fieldset>

      {system.groups.map((group) => (
        <Fieldset title={group.title} note={group.note} key={group.title}>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map((spec) => (
              <SpecField
                key={spec.key}
                spec={spec}
                value={data[spec.key]}
                onChange={(value) => setField(spec.key, value)}
              />
            ))}
          </div>
        </Fieldset>
      ))}

      <Fieldset title="Notas do mestre">
        <Textarea
          value={notes}
          rows={8}
          maxLength={20000}
          aria-label="Notas do mestre"
          onChange={(event) => setNotes(event.target.value)}
        />
      </Fieldset>
    </div>
  );
}
