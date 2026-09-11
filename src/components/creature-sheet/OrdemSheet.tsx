import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/Button";
import { uploadAsset } from "@/api/assets";
import { useSignedAssetUrls } from "@/api/assetUrls";
import { ApiError } from "@/api/client";
import { LuUpload, LuX } from "react-icons/lu";
import { AttributeStar } from "@/components/creature-sheet/AttributeStar";
import {
  newAttack,
  readAttacks,
  writeAttacks,
  MAX_ATTACKS,
  type CreatureAttack,
} from "@/helpers/bestiary/attacks";
import { readResourceMode } from "@/helpers/bestiary/resources";
import "@/styles/sheet.css";
import {
  elementColor,
  elements,
  skills,
  skillTotal,
  toNumber,
  type SkillSpec,
} from "@/helpers/bestiary/ordemParanormal";

interface OrdemSheetProps {
  data: Record<string, unknown>;
  notes: string;
  imageAssetId: string | null;
  onField: (key: string, value: unknown) => void;
  onNotes: (value: string) => void;
  onImage?: (assetId: string) => void;
}

function Portrait({
  assetId,
  onImage,
}: {
  assetId: string | null;
  onImage?: (assetId: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const urls = useSignedAssetUrls([assetId]);
  const url = assetId ? urls.get(assetId) : undefined;

  async function handleFile(file: File) {
    if (!onImage) return;
    setBusy(true);
    try {
      const asset = await uploadAsset(file, file.name);
      onImage(asset.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível enviar a imagem.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sh-portrait">
      {url ? <img src={url} alt="" /> : <span className="sh-portrait-empty">Sem retrato</span>}
      {onImage ? (
        <>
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
            size="icon-sm"
            variant="outline"
            className="sh-portrait-edit"
            disabled={busy}
            aria-label={url ? "Trocar retrato" : "Adicionar retrato"}
            onClick={() => input.current?.click()}
          >
            <LuUpload size={14} />
          </Button>
        </>
      ) : null}
    </div>
  );
}

function Prose({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="sh-block">
      <div className="sh-block-head">
        <h3>{label}</h3>
      </div>
      <textarea
        className="sh-prose"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function AttacksBlock({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (attacks: CreatureAttack[]) => void;
}) {
  const attacks = readAttacks(data);

  function patch(index: number, patchAttack: Partial<CreatureAttack>) {
    onChange(
      attacks.map((attack, position) =>
        position === index ? { ...attack, ...patchAttack } : attack,
      ),
    );
  }

  return (
    <div className="sh-block">
      <div className="sh-block-head">
        <h3>Ataques</h3>
        <span className="sh-spacer" />
        {attacks.length < MAX_ATTACKS ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...attacks, newAttack()])}
          >
            Adicionar ataque
          </Button>
        ) : null}
      </div>

      {attacks.length === 0 ? (
        <p className="sh-empty">
          Sem ataques cadastrados. Enquanto isso, o dossiê na mesa tenta ler os
          ataques do texto de “Ações”.
        </p>
      ) : (
        <div className="sh-attacks">
          <div className="sh-attacks-head">
            <span>Nome</span>
            <span>Bônus</span>
            <span>Dano</span>
            <span />
          </div>
          {attacks.map((attack, index) => (
            <div className="sh-attack" key={attack.id}>
              <input
                value={attack.name}
                maxLength={80}
                placeholder="Garras"
                aria-label={`Nome do ataque ${index + 1}`}
                onChange={(event) => patch(index, { name: event.target.value })}
              />
              <input
                type="number"
                value={attack.bonus}
                aria-label={`Bônus do ataque ${index + 1}`}
                onChange={(event) =>
                  patch(index, { bonus: Number(event.target.value) || 0 })
                }
              />
              <input
                value={attack.damage}
                maxLength={40}
                placeholder="2d6+4"
                aria-label={`Dano do ataque ${index + 1}`}
                onChange={(event) => patch(index, { damage: event.target.value })}
              />
              <button
                type="button"
                className="sh-skill-drop"
                aria-label={`Remover ataque ${index + 1}`}
                onClick={() =>
                  onChange(attacks.filter((_, position) => position !== index))
                }
              >
                <LuX size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrdemSheet({
  data,
  notes,
  imageAssetId,
  onField,
  onNotes,
  onImage,
}: OrdemSheetProps) {
  const resourceMode = readResourceMode(data);
  const chosen = skills.filter(
    (skill) => data[`sk_${skill.key}`] === true || skillTotal(data, skill) !== 0,
  );
  const remaining = skills.filter((skill) => !chosen.includes(skill));

  function dropSkill(skill: SkillSpec) {
    onField(`sk_${skill.key}`, false);
    onField(`sk_${skill.key}_treino`, 0);
    onField(`sk_${skill.key}_outros`, 0);
  }

  return (
    <div className="sh">
      <div className="sh-col">
        <Portrait assetId={imageAssetId} onImage={onImage} />
        <AttributeStar data={data} onChange={(key, value) => onField(key, value)} />

        <div className="sh-stats">
          <label className="sh-stat">
            <span>VD</span>
            <input
              value={String(data.vd ?? "")}
              placeholder="—"
              aria-label="Valor de desafio"
              onChange={(event) => onField("vd", event.target.value)}
            />
          </label>
          <label className="sh-stat is-wide">
            <span>Elemento</span>
            <select
              value={String(data.elemento ?? "")}
              aria-label="Elemento"
              style={{ color: data.elemento ? elementColor(data.elemento) : undefined }}
              onChange={(event) => onField("elemento", event.target.value)}
            >
              <option value="">—</option>
              {elements.map((element) => (
                <option key={element.value} value={element.value}>
                  {element.label}
                </option>
              ))}
            </select>
          </label>

          <label className="sh-stat">
            <span>PV</span>
            <input
              value={String(data.pv ?? "")}
              placeholder="—"
              inputMode="numeric"
              aria-label="Pontos de vida"
              onChange={(event) => onField("pv", event.target.value)}
            />
          </label>
          {resourceMode === "pd" ? (
            <label className="sh-stat">
              <span>PD</span>
              <input
                value={String(data.pd ?? "")}
                placeholder="—"
                inputMode="numeric"
                aria-label="Pontos de determinação"
                onChange={(event) => onField("pd", event.target.value)}
              />
            </label>
          ) : (
            <>
              <label className="sh-stat">
                <span>PE</span>
                <input
                  value={String(data.pe ?? "")}
                  placeholder="—"
                  inputMode="numeric"
                  aria-label="Pontos de esforço"
                  onChange={(event) => onField("pe", event.target.value)}
                />
              </label>
              <label className="sh-stat">
                <span>Sanidade</span>
                <input
                  value={String(data.san ?? "")}
                  placeholder="—"
                  inputMode="numeric"
                  aria-label="Sanidade"
                  onChange={(event) => onField("san", event.target.value)}
                />
              </label>
            </>
          )}
          <label className="sh-stat">
            <span>Deslocamento</span>
            <input
              value={String(data.deslocamento ?? "")}
              placeholder="9m"
              aria-label="Deslocamento"
              onChange={(event) => onField("deslocamento", event.target.value)}
            />
          </label>
        </div>

        <label className="sh-field">
          <span>Resistências</span>
          <textarea
            rows={3}
            value={String(data.resistencias ?? "")}
            placeholder="Resistência a Morte 5, vulnerável a Energia"
            onChange={(event) => onField("resistencias", event.target.value)}
          />
        </label>
      </div>

      <div className="sh-col">
        <div className="sh-block">
          <div className="sh-block-head">
            <h3>Perícias</h3>
            <span className="sh-spacer" />
            {remaining.length > 0 ? (
              <select
                className="sh-add"
                value=""
                aria-label="Adicionar perícia"
                onChange={(event) => {
                  if (event.target.value) onField(`sk_${event.target.value}`, true);
                }}
              >
                <option value="">Adicionar perícia…</option>
                {remaining.map((skill) => (
                  <option key={skill.key} value={skill.key}>
                    {skill.label}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {chosen.length === 0 ? (
            <p className="sh-empty">
              Nenhuma perícia listada. Fichas de criatura costumam trazer só as poucas
              que importam em jogo.
            </p>
          ) : (
            <div className="sh-skills">
              <div className="sh-skills-head">
                <span>Perícia</span>
                <span>Atrib.</span>
                <span>Treino</span>
                <span>Outros</span>
                <span>Total</span>
                <span />
              </div>

              {chosen.map((skill) => (
                <div className="sh-skill" key={skill.key}>
                  <span className="sh-skill-name">
                    {skill.label}
                    {skill.trainedOnly ? "*" : ""}
                    {skill.loadPenalty ? "+" : ""}
                  </span>
                  <span className="sh-skill-attr">{skill.attribute}</span>
                  <input
                    type="number"
                    value={toNumber(data[`sk_${skill.key}_treino`])}
                    aria-label={`${skill.label} treino`}
                    onChange={(event) =>
                      onField(`sk_${skill.key}_treino`, Number(event.target.value))
                    }
                  />
                  <input
                    type="number"
                    value={toNumber(data[`sk_${skill.key}_outros`])}
                    aria-label={`${skill.label} outros`}
                    onChange={(event) =>
                      onField(`sk_${skill.key}_outros`, Number(event.target.value))
                    }
                  />
                  <span className="sh-skill-total">
                    {skillTotal(data, skill) >= 0 ? "+" : ""}
                    {skillTotal(data, skill)}
                  </span>
                  <button
                    type="button"
                    className="sh-skill-drop"
                    aria-label={`Remover ${skill.label}`}
                    onClick={() => dropSkill(skill)}
                  >
                    <LuX size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="sh-legend">+ Penalidade de carga, * Somente treinada</p>
        </div>

        <AttacksBlock
          data={data}
          onChange={(attacks) => {
            const next = writeAttacks(data, attacks);
            onField("attacks", next.attacks);
          }}
        />

        <Prose
          label="Ações"
          value={String(data.acoes ?? "")}
          placeholder="Garras. +12 (2d6+4 corte)."
          onChange={(value) => onField("acoes", value)}
        />

        <Prose
          label="Habilidades"
          value={String(data.habilidades ?? "")}
          placeholder="Habilidades passivas, reações e rituais"
          onChange={(value) => onField("habilidades", value)}
        />

        <Prose
          label="Notas do mestre"
          value={notes}
          placeholder="Como usar, de onde veio, o que os jogadores ainda não sabem"
          onChange={onNotes}
        />
      </div>
    </div>
  );
}
