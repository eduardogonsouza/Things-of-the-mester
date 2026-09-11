import { LuDices } from "react-icons/lu";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { SearchBox } from "@/components/SearchBox";
import { cn } from "@/helpers/cn";
import { skills, type SkillSpec } from "@/helpers/bestiary/ordemParanormal";
import { rollDice, type RollResult } from "@/helpers/dice";
import type { AttributeKey, CharacterData } from "@/types/character";
import {
  EMPTY_NOTE,
  SECTION_HEADING,
  SECTION_TITLE,
} from "@/pages/character/components/sheetClasses";

type SkillEntry = CharacterData["skills"][string];
type SkillField = "trained" | "other";

const COLUMNS =
  "grid grid-cols-[minmax(105px,1fr)_30px_46px_46px_38px_32px] items-center gap-2 *:min-w-0 @max-[360px]:grid-cols-[minmax(90px,1fr)_26px_37px_37px_30px_30px] @max-[360px]:gap-1 @min-[600px]:grid-cols-[minmax(105px,1fr)_35px_55px_55px_40px_32px]";
const HEADINGS = ["Perícia", "Atr.", "Treino", "Outros", "Total", ""] as const;
const SKILL_INPUT =
  "h-7.25 px-0.75 text-center font-mono text-xs @max-[360px]:text-[11px]";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function formatModifier(total: number | null) {
  if (total === null) return "—";
  return total >= 0 ? `+${total}` : String(total);
}

function rollSkill(data: CharacterData, skill: SkillSpec) {
  const entry = data.skills[skill.key];
  const count = data.attributes[skill.attribute.toLowerCase() as AttributeKey];
  const modifier = (entry?.trained ?? 0) + (entry?.other ?? 0);
  const result = rollDice({
    sides: 20,
    count: count || 2,
    modifier,
    label: skill.label,
  });
  if (count === 0) result.total = Math.min(...result.rolls) + modifier;
  return result;
}

export interface SkillsPanelProps {
  data?: CharacterData;
  disabled: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  trainedOnly: boolean;
  onTrainedOnlyChange: (trainedOnly: boolean) => void;
  onSkillsChange: (skills: CharacterData["skills"]) => void;
  onRoll: (result: RollResult) => void;
  className?: string;
}

export function SkillsPanel({
  data,
  disabled,
  query,
  onQueryChange,
  trainedOnly,
  onTrainedOnlyChange,
  onSkillsChange,
  onRoll,
  className,
}: SkillsPanelProps) {
  const search = normalize(query);
  const visibleSkills = skills.filter(
    (skill) =>
      normalize(skill.label).includes(search) &&
      (!trainedOnly || (data?.skills[skill.key]?.trained ?? 0) > 0),
  );

  function setSkill(key: string, field: SkillField, value: number) {
    if (!data || !Number.isFinite(value)) return;
    onSkillsChange({
      ...data.skills,
      [key]: {
        ...(data.skills[key] ?? { trained: 0, other: 0 }),
        [field]: value,
      },
    });
  }

  return (
    <section
      id="ps-skills"
      aria-labelledby="ps-skills-title"
      className={cn("@container", className)}
    >
      <div className={SECTION_TITLE}>
        <h2 id="ps-skills-title" className={cn(SECTION_HEADING, "text-xl")}>
          Perícias
        </h2>
        <button
          type="button"
          aria-pressed={trainedOnly}
          onClick={() => onTrainedOnlyChange(!trainedOnly)}
          className="cursor-pointer rounded-md border border-line px-2.5 py-1.5 text-[11px] text-ink-300 outline-none focus-visible:shadow-focus aria-pressed:border-tally-400 aria-pressed:text-tally-300"
        >
          Só treinadas
        </button>
      </div>
      <SearchBox
        className="min-w-0"
        label="Buscar perícia"
        placeholder="Buscar perícia"
        value={query}
        onValueChange={onQueryChange}
      />
      <div
        className={cn(
          COLUMNS,
          "pt-5 pb-3 text-[9px] text-ink-400 @max-[360px]:text-[8px]",
        )}
      >
        {HEADINGS.map((heading, index) => (
          <span key={heading} className={index > 0 ? "text-center" : undefined}>
            {heading}
          </span>
        ))}
      </div>
      <div>
        {visibleSkills.length === 0 && (
          <p className={EMPTY_NOTE}>Nenhuma perícia encontrada.</p>
        )}
        {visibleSkills.map((skill) => (
          <SkillRow
            key={skill.key}
            skill={skill}
            entry={data?.skills[skill.key]}
            hasData={!!data}
            disabled={disabled}
            onChange={(field, value) => setSkill(skill.key, field, value)}
            onRoll={() => data && onRoll(rollSkill(data, skill))}
          />
        ))}
      </div>
      <p className="mt-4 text-[10px] text-ink-400">* Somente treinada.</p>
    </section>
  );
}

function SkillRow({
  skill,
  entry,
  hasData,
  disabled,
  onChange,
  onRoll,
}: {
  skill: SkillSpec;
  entry?: SkillEntry;
  hasData: boolean;
  disabled: boolean;
  onChange: (field: SkillField, value: number) => void;
  onRoll: () => void;
}) {
  const total = hasData ? (entry?.trained ?? 0) + (entry?.other ?? 0) : null;
  const locked = !!skill.trainedOnly && !entry?.trained;

  return (
    <div
      className={cn(
        COLUMNS,
        "min-h-11.25 border-t border-line-soft hover:bg-ink-900 @min-[600px]:min-h-12",
      )}
    >
      <span className="text-[13px] @max-[360px]:text-xs">
        {skill.label}
        {skill.trainedOnly && (
          <sup className="ml-0.75 text-[9px] text-ink-400">*</sup>
        )}
      </span>
      <span className="text-center font-mono text-[10px] text-ink-400 @max-[360px]:text-[9px]">
        {skill.attribute}
      </span>
      <Input
        type="number"
        aria-label={`Treino em ${skill.label}`}
        className={SKILL_INPUT}
        value={hasData ? (entry?.trained ?? 0) : ""}
        disabled={disabled}
        onChange={(event) => onChange("trained", Number(event.target.value))}
      />
      <Input
        type="number"
        aria-label={`Outros em ${skill.label}`}
        className={SKILL_INPUT}
        value={hasData ? (entry?.other ?? 0) : ""}
        disabled={disabled}
        onChange={(event) => onChange("other", Number(event.target.value))}
      />
      <strong className="text-center font-mono text-xs font-normal text-ink-200">
        {formatModifier(total)}
      </strong>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Rolar ${skill.label}`}
        disabled={!hasData || locked}
        onClick={onRoll}
      >
        <LuDices />
      </Button>
    </div>
  );
}
