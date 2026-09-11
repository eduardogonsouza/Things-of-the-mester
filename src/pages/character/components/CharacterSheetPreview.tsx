import { PlayerCharacterSheet } from "@/pages/character/components/PlayerCharacterSheet";

/** Visualização vazia: não cria personagem, catálogo ou valores de teste. */
export function CharacterSheetPreview() {
  return (
    <div className="min-h-screen bg-ink-950">
      <header className="flex justify-between border-b border-line px-8 py-5 text-xs text-ink-300 max-[520px]:px-3 max-[520px]:py-4.5">
        <span>Ficha de personagem</span>
        <a href="/sandbox.html?view=components" className="hover:text-paper">
          Componentes ↗
        </a>
      </header>
      <div className="mx-auto max-w-[1800px] px-8 pt-7 max-[820px]:px-4.5 max-[820px]:pt-5.5 max-[520px]:px-3 max-[520px]:pt-5">
        <PlayerCharacterSheet sheet={null} catalog={null} />
      </div>
    </div>
  );
}
