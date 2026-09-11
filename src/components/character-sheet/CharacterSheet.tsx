import { Field } from "@/components/Field";
import { Fieldset } from "@/components/Fieldset";
import { Input } from "@/components/Input";
import { NativeSelect } from "@/components/NativeSelect";
import { Switch } from "@/components/Switch";
import { SwitchRow } from "@/components/SwitchRow";
import { Textarea } from "@/components/Textarea";
import { SheetInventory } from "@/components/character-sheet/SheetInventory";
import { SheetPowers } from "@/components/character-sheet/SheetPowers";
import { SheetSkills } from "@/components/character-sheet/SheetSkills";
import { attributes } from "@/helpers/bestiary/ordemParanormal";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import {
  classVitals,
  effortLimitForNex,
  patenteForPrestige,
} from "@/helpers/ordem/rules";
import type { CharacterDataState } from "@/hooks/useCharacterData";
import type { AttributeKey, CharacterData, CharacterIdentity } from "@/types/character";

const PROSE_FIELDS: Array<{ key: keyof Omit<CharacterIdentity, "player">; label: string }> = [
  { key: "appearance", label: "Aparência" },
  { key: "personality", label: "Personalidade" },
  { key: "background", label: "Histórico" },
  { key: "objective", label: "Objetivo" },
];

export function CharacterSheet({
  sheet,
  catalog,
}: {
  sheet: CharacterDataState;
  catalog: OrdemCatalog;
}) {
  const { data, readOnly, patch } = sheet;
  const disabled = readOnly;

  const { classes, origins, nexLevels } = catalog;
  const klass = catalog.findClass(data.klass?.id);
  const trails = catalog.trailsForClass(data.klass?.id);
  const maxVitals = klass
    ? classVitals(klass, data.attributes, data.progression.nex, nexLevels)
    : null;

  function setIdentity(key: keyof CharacterIdentity, value: string) {
    patch({ identity: { ...data.identity, [key]: value } });
  }

  function setVital(key: keyof CharacterData["vitals"], value: number) {
    patch({ vitals: { ...data.vitals, [key]: value } });
  }

  return (
    <div className="flex flex-col gap-4">
      <Fieldset title="Agente">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <Field label="Origem" htmlFor="sheet-origin">
            <NativeSelect
              id="sheet-origin"
              disabled={disabled}
              value={data.origin?.id ?? ""}
              onChange={(event) => {
                const found = catalog.findOrigin(event.target.value);
                patch({ origin: found ? { id: found.id, label: found.name } : null });
              }}
            >
              <option value="">Sem origem</option>
              {origins.map((origin) => (
                <option key={origin.id} value={origin.id}>
                  {origin.name}
                </option>
              ))}
              {data.origin && !catalog.findOrigin(data.origin.id) ? (
                <option value={data.origin.id}>{data.origin.label}</option>
              ) : null}
            </NativeSelect>
          </Field>

          <Field label="Classe" htmlFor="sheet-class">
            <NativeSelect
              id="sheet-class"
              disabled={disabled}
              value={data.klass?.id ?? ""}
              onChange={(event) => {
                const found = catalog.findClass(event.target.value);
                const trail = catalog.findTrail(data.trail?.id);
                patch({
                  klass: found ? { id: found.id, label: found.name } : null,
                  trail: trail && trail.classId === found?.id ? data.trail : null,
                });
              }}
            >
              <option value="">Sem classe</option>
              {classes.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
              {data.klass && !catalog.findClass(data.klass.id) ? (
                <option value={data.klass.id}>{data.klass.label}</option>
              ) : null}
            </NativeSelect>
          </Field>

          <Field label="Trilha" htmlFor="sheet-trail">
            <NativeSelect
              id="sheet-trail"
              disabled={disabled || trails.length === 0}
              value={data.trail?.id ?? ""}
              onChange={(event) => {
                const found = catalog.findTrail(event.target.value);
                patch({ trail: found ? { id: found.id, label: found.name } : null });
              }}
            >
              <option value="">
                {trails.length === 0 ? "Escolha uma classe antes" : "Sem trilha"}
              </option>
              {trails.map((trail) => (
                <option key={trail.id} value={trail.id}>
                  {trail.name}
                </option>
              ))}
              {data.trail && !catalog.findTrail(data.trail.id) ? (
                <option value={data.trail.id}>{data.trail.label}</option>
              ) : null}
            </NativeSelect>
          </Field>

          <Field
            label="NEX"
            htmlFor="sheet-nex"
            hint={`Limite de ${effortLimitForNex(nexLevels, data.progression.nex)} PE por turno`}
          >
            <NativeSelect
              id="sheet-nex"
              disabled={disabled}
              value={data.progression.nex}
              onChange={(event) =>
                patch({ progression: { nex: Number(event.target.value) } })
              }
            >
              {nexLevels.map((level) => (
                <option key={level.nex} value={level.nex}>
                  {level.nex}%
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <Field label="Patente" hint="Vem do prestígio, não do NEX.">
          <p className="flex h-9 items-center text-sm text-paper">
            {patenteForPrestige(catalog.patentes, data.inventory.prestige)?.name ??
              "—"}
          </p>
        </Field>

        <SwitchRow
          label="Sobrevivendo ao Horror"
          hint="Troca Pontos de Esforço e Sanidade por Pontos de Determinação."
        >
          <Switch
            checked={data.resource === "pd"}
            disabled={disabled}
            onCheckedChange={(checked) => patch({ resource: checked ? "pd" : "pe-san" })}
          />
        </SwitchRow>
      </Fieldset>

      <Fieldset title="Atributos">
        <ul className="grid list-none grid-cols-5 gap-2 p-0 sm:max-w-md sm:gap-3">
          {attributes.map((attribute) => {
            const key = attribute.key as AttributeKey;
            return (
              <li key={key} className="flex flex-col items-center gap-1.5">
                <span className="eyebrow text-ink-400" title={attribute.label}>
                  {attribute.short}
                </span>
                <Input
                  type="number"
                  aria-label={attribute.label}
                  className="h-11 px-1 text-center text-lg"
                  disabled={disabled}
                  value={data.attributes[key]}
                  onChange={(event) =>
                    patch({
                      attributes: {
                        ...data.attributes,
                        [key]: Number(event.target.value),
                      },
                    })
                  }
                />
              </li>
            );
          })}
        </ul>
      </Fieldset>

      <Fieldset
        title="Recursos"
        note={maxVitals ? undefined : "Escolha uma classe para calcular os máximos."}
      >
        <div className="grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
          <VitalField
            id="sheet-pv"
            label="Pontos de Vida"
            value={data.vitals.pv}
            max={maxVitals ? maxVitals.pv : null}
            disabled={disabled}
            onChange={(next) => setVital("pv", next)}
          />

          {data.resource === "pd" ? (
            <VitalField
              id="sheet-pd"
              label="Determinação"
              value={data.vitals.pd}
              max={maxVitals ? maxVitals.pd : null}
              disabled={disabled}
              onChange={(next) => setVital("pd", next)}
            />
          ) : (
            <>
              <VitalField
                id="sheet-pe"
                label="Pontos de Esforço"
                value={data.vitals.pe}
                max={maxVitals ? maxVitals.pe : null}
                disabled={disabled}
                onChange={(next) => setVital("pe", next)}
              />
              <VitalField
                id="sheet-san"
                label="Sanidade"
                value={data.vitals.san}
                max={maxVitals ? maxVitals.san : null}
                disabled={disabled}
                onChange={(next) => setVital("san", next)}
              />
            </>
          )}
        </div>
      </Fieldset>

      <Fieldset title="Perícias">
        <SheetSkills
          data={data}
          disabled={disabled}
          onChange={(skills) => patch({ skills })}
        />
      </Fieldset>

      <Fieldset title="Poderes">
        <SheetPowers
          data={data}
          catalog={catalog}
          disabled={disabled}
          onChange={(powers) => patch({ powers })}
        />
      </Fieldset>

      <Fieldset
        title="Inventário"
        note="Itens de catálogo e de campanha guardam nome e espaços como estavam quando foram pegos."
      >
        <SheetInventory
          data={data}
          disabled={disabled}
          onChange={(inventory) => patch({ inventory })}
        />
      </Fieldset>

      <Fieldset title="Descrição">
        <div className="grid gap-4 lg:grid-cols-2">
          {PROSE_FIELDS.map((field) => (
            <Field key={field.key} label={field.label} htmlFor={`sheet-${field.key}`}>
              <Textarea
                id={`sheet-${field.key}`}
                rows={5}
                disabled={disabled}
                value={data.identity[field.key]}
                onChange={(event) => setIdentity(field.key, event.target.value)}
              />
            </Field>
          ))}
        </div>
      </Fieldset>
    </div>
  );
}

function VitalField({
  id,
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  max: number | null;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={max === null ? undefined : `Máximo ${max}`}
    >
      <Input
        id={id}
        type="number"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Field>
  );
}
