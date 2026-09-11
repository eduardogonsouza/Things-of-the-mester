import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Page } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { useCreateCharacter } from "@/hooks/characterQueries";
import { useOrdemCatalog } from "@/hooks/catalogQueries";
import { ErrorState, ListSkeleton } from "@/components/states";
import { attributePointsLeft } from "@/helpers/ordem/rules";
import {
  buildCharacterData,
  characterName,
  emptyWizardDraft,
  type WizardDraft,
} from "@/helpers/character/draft";
import {
  WizardRail,
  type WizardStep,
} from "@/pages/character-wizard/components/WizardRail";
import { StepAttributes } from "@/pages/character-wizard/components/StepAttributes";
import { StepOrigin } from "@/pages/character-wizard/components/StepOrigin";
import { StepClass } from "@/pages/character-wizard/components/StepClass";
import { StepFinishing } from "@/pages/character-wizard/components/StepFinishing";
import { LuArrowLeft, LuArrowRight, LuCheck } from "react-icons/lu";

const STEPS: WizardStep[] = [
  { id: "atributos", label: "Atributos" },
  { id: "origem", label: "Origem" },
  { id: "classe", label: "Classe" },
  { id: "toques", label: "Toques Finais" },
];

export function CharacterWizardPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const campaignId = params.get("campanha");

  const [draft, setDraft] = useState<WizardDraft>(emptyWizardDraft);
  const [step, setStep] = useState(0);

  const createCharacter = useCreateCharacter();
  const { catalog, pending, failed, retry } = useOrdemCatalog();

  function finish(source: WizardDraft) {
    createCharacter.mutate(
      {
        campaignId,
        name: characterName(source),
        playerName: source.identity.player.trim() || null,
        data: buildCharacterData(source, catalog),
      },
      {
        onSuccess: (character) =>
          navigate(`/fichas/${character.id}`, { replace: true }),
      },
    );
  }

  return (
    <Page
      title="Novo personagem"
      breadcrumbs={[
        { label: "Minhas fichas", to: "/fichas" },
        { label: "Novo personagem" },
      ]}
      actions={
        <Button
          variant="outline"
          disabled={createCharacter.isPending}
          onClick={() => finish(emptyWizardDraft())}
        >
          Começar em branco
        </Button>
      }
    >
      {pending ? <ListSkeleton rows={3} /> : null}

      {failed ? (
        <ErrorState
          message="Não foi possível carregar o catálogo de Ordem Paranormal."
          onRetry={retry}
        />
      ) : null}

      {pending || failed ? null : (
        <div className="flex w-full max-w-5xl flex-col gap-6">
          <WizardRail
            steps={STEPS}
            current={step}
            onSelect={(index) => {
              setStep(index);
            }}
          />

          <section className="flex flex-col gap-6">
            {step === 0 ? (
              <StepAttributes draft={draft} onChange={setDraft} />
            ) : null}
            {step === 1 ? (
              <StepOrigin draft={draft} catalog={catalog} onChange={setDraft} />
            ) : null}
            {step === 2 ? (
              <StepClass draft={draft} catalog={catalog} onChange={setDraft} />
            ) : null}
            {step === 3 ? (
              <StepFinishing draft={draft} onChange={setDraft} />
            ) : null}
          </section>

          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line-soft pt-5">
            {step !== 0 && (
              <Button
                variant="ghost"
                onClick={() => setStep((current) => Math.max(0, current - 1))}
              >
                <LuArrowLeft size={14} />
                Voltar
              </Button>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {step < STEPS.length - 1 ? (
                <Button
                  variant="outline"
                  onClick={() => setStep((current) => current + 1)}
                >
                  Avançar
                  <LuArrowRight size={14} />
                </Button>
              ) : null}
              <Button
                variant="tally"
                disabled={createCharacter.isPending}
                onClick={() => finish(draft)}
              >
                <LuCheck size={14} />
                {createCharacter.isPending ? "Criando…" : "Finalizar"}
              </Button>
            </div>
          </footer>
        </div>
      )}
    </Page>
  );
}
