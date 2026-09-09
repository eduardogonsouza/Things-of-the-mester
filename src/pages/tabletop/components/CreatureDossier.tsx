import { useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ScrollArea } from "@/components/ScrollArea";
import { SearchBox } from "@/components/SearchBox";
import { LuPlus, LuTrash2, LuX } from "react-icons/lu";
import {
  DIE_SIDES,
  formatModifier,
  parseDiceExpression,
  rollDice,
  type RollResult,
} from "@/helpers/dice";
import type { TokenEntity } from "@/helpers/model";
import { resolveAttacks, type CreatureAttack } from "@/helpers/bestiary/attacks";
import { readResourceMode } from "@/helpers/bestiary/resources";
import {
  activeSkills,
  attributes,
  elementLabel,
  skillTotal,
  toNumber,
} from "@/helpers/bestiary/ordemParanormal";
import { useSignedAssetUrls } from "@/api/assetUrls";
import type { Creature } from "@/types/api";
import { useCreature, useCreatures } from "@/hooks/bestiaryQueries";
import "@/styles/dossier.css";

export interface CreatureDossierProps {
  creatureId: string | null;
  token: TokenEntity | null;
  onLinkCreature: (creatureId: string | null) => void;
  onPatchToken: (patch: Partial<TokenEntity>) => void;
  onRoll: (result: RollResult) => void;
  onClose: () => void;
}

function readString(data: Record<string, unknown>, key: string): string {
  const value = data[key];
  return typeof value === "string" ? value : "";
}

function Resource({
  label,
  value,
  onChange,
}: {
  label: string;
  value: { current: number; max: number };
  onChange: (next: { current: number; max: number }) => void;
}) {
  const ratio = value.max > 0 ? Math.max(0, Math.min(1, value.current / value.max)) : 0;

  return (
    <div className="dossier-resource">
      <span className="eyebrow text-ink-400">{label}</span>
      <div className="dossier-resource-track" aria-hidden="true">
        <span style={{ width: `${ratio * 100}%` }} />
      </div>
      <div className="dossier-resource-controls">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`Reduzir ${label}`}
          onClick={() => onChange({ ...value, current: value.current - 1 })}
        >
          −
        </Button>
        <Input
          type="number"
          aria-label={`${label} atual`}
          value={value.current}
          onChange={(event) =>
            onChange({ ...value, current: Number(event.target.value) || 0 })
          }
        />
        <span className="dossier-resource-sep">/</span>
        <Input
          type="number"
          aria-label={`${label} máximo`}
          value={value.max}
          onChange={(event) =>
            onChange({ ...value, max: Number(event.target.value) || 0 })
          }
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`Aumentar ${label}`}
          onClick={() => onChange({ ...value, current: value.current + 1 })}
        >
          +
        </Button>
      </div>
    </div>
  );
}

function AttackRow({
  attack,
  onRollAttack,
  onRollDamage,
}: {
  attack: CreatureAttack;
  onRollAttack: (attack: CreatureAttack) => void;
  onRollDamage: (attack: CreatureAttack) => void;
}) {
  const damage = attack.damage ? parseDiceExpression(attack.damage) : null;

  return (
    <li className="dossier-attack">
      <span className="dossier-attack-name" title={attack.notes || attack.name}>
        {attack.name}
      </span>
      <div className="dossier-attack-actions">
        <Button
          type="button"
          variant="outline"
          size="sm"
          title={`Rolar ataque de ${attack.name}`}
          onClick={() => onRollAttack(attack)}
        >
          <span className="numeral">{formatModifier(attack.bonus)}</span>
        </Button>
        {damage ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            title={`Rolar dano de ${attack.name}`}
            onClick={() => onRollDamage(attack)}
          >
            <span className="numeral">{attack.damage}</span>
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function CreaturePicker({
  title,
  eyebrow,
  onPick,
  onClose,
}: {
  title: string;
  eyebrow: string;
  onPick: (creature: Creature, imageUrl: string | undefined) => void;
  onClose: () => void;
}) {
  const creatures = useCreatures();
  const [query, setQuery] = useState("");
  const urls = useSignedAssetUrls(
    (creatures.data ?? []).map((creature) => creature.imageAssetId),
  );

  const list = useMemo(() => {
    const all = creatures.data ?? [];
    const normalized = query.trim().toLowerCase();
    if (!normalized) return all;
    return all.filter((creature) =>
      creature.name.toLowerCase().includes(normalized),
    );
  }, [creatures.data, query]);

  return (
    <aside className="dossier" aria-label={title}>
      <header className="dossier-header">
        <div>
          <p className="eyebrow text-tally-500">{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Fechar dossiê"
          onClick={onClose}
        >
          <LuX size={16} />
        </Button>
      </header>

      <div className="dossier-search">
        <SearchBox
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar criatura…"
          label="Buscar criatura no bestiário"
        />
      </div>

      <ScrollArea className="dossier-scroll">
        {creatures.isPending ? (
          <p className="dossier-note">Carregando o bestiário…</p>
        ) : null}
        {creatures.isError ? (
          <p className="dossier-note">Não foi possível carregar o bestiário.</p>
        ) : null}
        {creatures.isSuccess && list.length === 0 ? (
          <p className="dossier-note">
            {query
              ? "Nenhuma criatura com esse nome."
              : "Seu bestiário está vazio. Crie uma criatura para poder vincular."}
          </p>
        ) : null}
        <ul className="dossier-picker-list">
          {list.map((creature) => (
            <li key={creature.id}>
              <button
                type="button"
                onClick={() =>
                  onPick(
                    creature,
                    creature.imageAssetId
                      ? urls.get(creature.imageAssetId)
                      : undefined,
                  )
                }
              >
                <span className="dossier-picker-name">{creature.name}</span>
                <LuPlus size={13} />
              </button>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </aside>
  );
}

export function CreatureDossier({
  creatureId,
  token,
  onLinkCreature,
  onPatchToken,
  onRoll,
  onClose,
}: CreatureDossierProps) {
  const [picking, setPicking] = useState(false);
  const creature = useCreature(creatureId ?? "");

  if (!token && !creatureId) {
    return (
      <aside className="dossier" aria-label="Dossiê da criatura">
        <header className="dossier-header">
          <div>
            <p className="eyebrow text-tally-500">Bestiário</p>
            <h2>Dossiê</h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Fechar dossiê"
            onClick={onClose}
          >
            <LuX size={16} />
          </Button>
        </header>
        <p className="dossier-note">
          Selecione um token na mesa, ou abra a ficha por um token da biblioteca.
        </p>
      </aside>
    );
  }

  if (picking || !creatureId) {
    return (
      <CreaturePicker
        eyebrow="Bestiário"
        title="Vincular ficha"
        onClose={picking ? () => setPicking(false) : onClose}
        onPick={(picked) => {
          onLinkCreature(picked.id);
          setPicking(false);
        }}
      />
    );
  }

  const data = creature.data?.data ?? {};
  const skills = activeSkills(data);
  const actionsText = readString(data, "acoes");
  const { attacks, source } = resolveAttacks(data, actionsText);
  const element = elementLabel(data.elemento);

  const hp = token?.hp ?? { current: 0, max: 0 };
  const pe = token?.pe ?? { current: 0, max: 0 };
  const san = token?.san ?? { current: 0, max: 0 };
  const pd = token?.pd ?? { current: 0, max: 0 };
  const resourceMode = readResourceMode(data);

  function publish(result: RollResult) {
    onRoll(result);
  }

  function rollSkillCheck(label: string, attribute: string, modifier: number) {
    const dice = Math.max(1, toNumber(data[attribute.toLowerCase()]) || 1);
    publish(
      rollDice({
        sides: DIE_SIDES.d20,
        count: dice,
        modifier,
        mode: "keep-highest",
        label,
      }),
    );
  }

  return (
    <aside className="dossier" aria-label={`Dossiê de ${creature.data?.name ?? ""}`}>
      <header className="dossier-header">
        <div>
          <p className="eyebrow text-tally-500">Dossiê</p>
          <h2>{creature.data?.name ?? "Criatura"}</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Fechar dossiê"
          onClick={onClose}
        >
          <LuX size={16} />
        </Button>
      </header>

      <ScrollArea className="dossier-scroll">
        {creature.isPending ? <p className="dossier-note">Abrindo a ficha…</p> : null}
        {creature.isError ? (
          <p className="dossier-note">
            Não foi possível carregar a ficha desta criatura.
          </p>
        ) : null}

        {creature.data ? (
          <>
            {token ? (
            <section className="dossier-section">
              <div className="dossier-resources">
                <Resource
                  label="PV"
                  value={hp}
                  onChange={(next) => onPatchToken({ hp: next })}
                />
                {resourceMode === "pd" ? (
                  <Resource
                    label="PD"
                    value={pd}
                    onChange={(next) => onPatchToken({ pd: next })}
                  />
                ) : (
                  <>
                    <Resource
                      label="PE"
                      value={pe}
                      onChange={(next) => onPatchToken({ pe: next })}
                    />
                    <Resource
                      label="SAN"
                      value={san}
                      onChange={(next) => onPatchToken({ san: next })}
                    />
                  </>
                )}
              </div>
              <div className="dossier-resource-sync">
                <p className="dossier-note">
                  Estes valores são deste token. Outros tokens da mesma ficha têm
                  os seus.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  title="Copiar os valores da ficha para este token"
                  onClick={() => {
                    const pool = (value: unknown) => {
                      const total = toNumber(value);
                      return { current: total, max: total };
                    };
                    onPatchToken(
                      resourceMode === "pd"
                        ? { hp: pool(data.pv), pd: pool(data.pd) }
                        : {
                            hp: pool(data.pv),
                            pe: pool(data.pe),
                            san: pool(data.san),
                          },
                    );
                  }}
                >
                  Puxar da ficha
                </Button>
              </div>
            </section>
            ) : (
              <p className="dossier-note">
                Ficha da biblioteca. Coloque o token na mesa para controlar os
                recursos desta criatura.
              </p>
            )}

            <section className="dossier-section">
              <p className="dossier-section-title">Atributos</p>
              <ul className="dossier-attributes">
                {attributes.map((attribute) => (
                  <li key={attribute.key}>
                    <button
                      type="button"
                      title={`Rolar ${attribute.label}`}
                      onClick={() =>
                        rollSkillCheck(attribute.label, attribute.key, 0)
                      }
                    >
                      <b className="numeral">{toNumber(data[attribute.key])}</b>
                      <small>{attribute.short}</small>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="dossier-meta">
                {["vd", "deslocamento"]
                  .map((key) => readString(data, key))
                  .filter(Boolean)
                  .concat(element ? [element] : [])
                  .join(" · ")}
              </p>
            </section>

            {skills.length > 0 ? (
              <section className="dossier-section">
                <p className="dossier-section-title">Perícias</p>
                <ul className="dossier-skills">
                  {skills.map((skill) => {
                    const total = skillTotal(data, skill);
                    return (
                      <li key={skill.key}>
                        <button
                          type="button"
                          title={`Rolar ${skill.label}`}
                          onClick={() =>
                            rollSkillCheck(skill.label, skill.attribute, total)
                          }
                        >
                          <span>{skill.label}</span>
                          <b className="numeral">{formatModifier(total)}</b>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {attacks.length > 0 ? (
              <section className="dossier-section">
                <p className="dossier-section-title">Ataques</p>
                <ul className="dossier-attacks">
                  {attacks.map((attack) => (
                    <AttackRow
                      key={attack.id}
                      attack={attack}
                      onRollAttack={(entry) =>
                        publish(
                          rollDice({
                            sides: DIE_SIDES.d20,
                            count: 1,
                            modifier: entry.bonus,
                            mode: "keep-highest",
                            label: entry.name,
                          }),
                        )
                      }
                      onRollDamage={(entry) => {
                        const expression = parseDiceExpression(entry.damage);
                        if (!expression) return;
                        publish(
                          rollDice({
                            sides: expression.sides,
                            count: expression.count,
                            modifier: expression.modifier,
                            mode: "sum",
                            label: `${entry.name} — dano`,
                          }),
                        );
                      }}
                    />
                  ))}
                </ul>
                {source === "parsed" ? (
                  <p className="dossier-note">
                    Lido do texto de “Ações”. Cadastre ataques na ficha para ter
                    controle exato.
                  </p>
                ) : null}
              </section>
            ) : null}

            {readString(data, "habilidades") ? (
              <section className="dossier-section">
                <p className="dossier-section-title">Habilidades</p>
                <p className="dossier-prose">{readString(data, "habilidades")}</p>
              </section>
            ) : null}

            {creature.data.notes ? (
              <section className="dossier-section">
                <p className="dossier-section-title">Notas do mestre</p>
                <p className="dossier-prose">{creature.data.notes}</p>
              </section>
            ) : null}
          </>
        ) : null}
      </ScrollArea>

      <footer className="dossier-footer">
        <Button type="button" variant="ghost" size="sm" onClick={() => setPicking(true)}>
          Trocar ficha
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="danger"
          onClick={() => onLinkCreature(null)}
        >
          <LuTrash2 size={13} />
          Desvincular
        </Button>
        <a
          href={`/bestiario/${creatureId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="dossier-open-full"
        >
          Abrir ficha
        </a>
      </footer>
    </aside>
  );
}
