import { useRef, useState } from "react";
import { cn } from "@/helpers/cn";
import type { RollResult } from "@/helpers/dice";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import type { CharacterDataState } from "@/hooks/useCharacterData";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { CharacterData } from "@/types/character";
import { SheetDiceDrawer } from "@/pages/character/components/SheetDiceDrawer";
import {
  SheetIdentity,
  type PlayerSheetIdentity,
} from "@/pages/character/components/SheetIdentity";
import { SheetOverview } from "@/pages/character/components/SheetOverview";
import { SheetTabContent } from "@/pages/character/components/SheetTabContent";
import {
  SheetTabs,
  isContentTab,
  tabId,
  tabsFor,
  type SheetTab,
} from "@/pages/character/components/SheetTabs";
import { SkillsPanel } from "@/pages/character/components/SkillsPanel";

export type { PlayerSheetIdentity } from "@/pages/character/components/SheetIdentity";

export interface PlayerCharacterSheetProps {
  sheet: CharacterDataState | null;
  catalog: OrdemCatalog | null;
  identity?: PlayerSheetIdentity;
  onIdentityChange?: (identity: PlayerSheetIdentity) => void;
  onRoll?: (result: RollResult) => void;
  portraitUrl?: string | null;
  onPortraitChange?: (file: File) => void;
  movementMeters?: number | null;
  carryingCapacity?: number | null;
}

const COMPACT_QUERY = "(max-width: 1250px)";
const NARROW_QUERY = "(max-width: 820px)";

const LAYOUT =
  "grid grid-cols-[minmax(0,4fr)_minmax(0,3fr)_minmax(0,3fr)] items-start gap-7 pb-16 *:min-w-0 max-[1250px]:grid-cols-[280px_minmax(430px,1fr)] max-[1250px]:gap-6.5 max-[820px]:flex max-[820px]:flex-col max-[820px]:gap-7.5 max-[820px]:*:w-full";
const SKILLS_COLUMN =
  "border-x border-line px-5.5 max-[1250px]:border-r-0 max-[1250px]:pr-0 max-[820px]:border-0 max-[820px]:p-0";

/** Apresentação controlada. A página atual continua responsável por carregar e salvar. */
export function PlayerCharacterSheet({
  sheet,
  catalog,
  identity,
  onIdentityChange,
  onRoll,
  portraitUrl,
  onPortraitChange,
  movementMeters,
  carryingCapacity,
}: PlayerCharacterSheetProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const data = sheet?.data;
  const disabled = !sheet || sheet.readOnly;
  const compact = useMediaQuery(COMPACT_QUERY);
  const narrow = useMediaQuery(NARROW_QUERY);
  const visibleTabs = tabsFor(compact, narrow);
  const [selectedTab, setTab] = useState<SheetTab>("Personagem");
  const tab = visibleTabs.includes(selectedTab) ? selectedTab : visibleTabs[0];
  const contentTab = isContentTab(tab) ? tab : null;
  const showCharacter = !compact || tab === "Personagem";
  const showSkills = !compact || tab === (narrow ? "Perícias" : "Personagem");
  const [query, setQuery] = useState("");
  const [trainedOnly, setTrainedOnly] = useState(false);
  const [diceOpen, setDiceOpen] = useState(false);
  const [rolls, setRolls] = useState<RollResult[]>([]);
  const [previewHorror, setPreviewHorror] = useState(false);
  const horror = data ? data.resource === "pd" : previewHorror;

  function scrollToSheetTop() {
    const root = rootRef.current;
    if (root && root.getBoundingClientRect().top < 0) {
      root.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function selectTab(next: SheetTab) {
    setTab(next);
    if (compact) requestAnimationFrame(scrollToSheetTop);
  }

  function panelsFor(name: SheetTab) {
    if (name === "Perícias") return "ps-skills";
    if (name !== "Personagem") return "ps-tabpanel";
    return narrow
      ? "ps-identity ps-overview"
      : "ps-identity ps-overview ps-skills";
  }

  function patch(partial: Partial<CharacterData>) {
    if (!disabled) sheet?.patch(partial);
  }

  function record(roll: RollResult) {
    setRolls((previous) => [roll, ...previous].slice(0, 50));
    setDiceOpen(true);
    onRoll?.(roll);
  }

  function changeHorror(checked: boolean) {
    if (data) patch({ resource: checked ? "pd" : "pe-san" });
    else setPreviewHorror(checked);
  }

  const tabs = (
    <SheetTabs
      tabs={visibleTabs}
      selected={tab}
      variant={compact ? "dock" : "inline"}
      controls={panelsFor}
      onSelect={selectTab}
    />
  );

  return (
    <div ref={rootRef} className="flex min-h-dvh w-full flex-col text-paper">
      {showCharacter && (
        <SheetIdentity
          data={data}
          catalog={catalog}
          identity={identity}
          disabled={disabled}
          onIdentityChange={onIdentityChange}
          onPatch={patch}
          portraitUrl={portraitUrl}
          onPortraitChange={onPortraitChange}
        />
      )}

      <div className={cn(LAYOUT, showCharacter && "pt-6")}>
        {showCharacter && (
          <SheetOverview
            data={data}
            catalog={catalog}
            disabled={disabled}
            horror={horror}
            horrorLocked={sheet?.readOnly ?? false}
            onHorrorChange={changeHorror}
            movementMeters={movementMeters}
            onPatch={patch}
          />
        )}

        {showSkills && (
          <SkillsPanel
            className={SKILLS_COLUMN}
            data={data}
            disabled={disabled}
            query={query}
            onQueryChange={setQuery}
            trainedOnly={trainedOnly}
            onTrainedOnlyChange={setTrainedOnly}
            onSkillsChange={(skills) => patch({ skills })}
            onRoll={record}
          />
        )}

        {contentTab && (
          <section className="max-[1250px]:col-span-full">
            {!compact && tabs}
            <div
              id="ps-tabpanel"
              role="tabpanel"
              aria-labelledby={tabId(tab)}
              className={compact ? undefined : "pt-5.5"}
            >
              <SheetTabContent
                tab={contentTab}
                data={data}
                catalog={catalog}
                disabled={disabled}
                carryingCapacity={carryingCapacity}
                onPatch={patch}
                onRoll={record}
              />
            </div>
          </section>
        )}
      </div>

      <div className="sticky bottom-0 z-40 mt-auto">
        <SheetDiceDrawer
          open={diceOpen}
          onOpenChange={setDiceOpen}
          rolls={rolls}
          onClear={() => setRolls([])}
        />
        {compact && tabs}
      </div>
    </div>
  );
}
