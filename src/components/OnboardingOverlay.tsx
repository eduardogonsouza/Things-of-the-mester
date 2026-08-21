import React, { useState } from "react";
import { Button } from "@/components/ui/button";

const ONBOARDING_FEATURES = [
  {
    icon: "🗺️",
    title: "Navegação & Zoom",
    description: "Roda do mouse para zoom, segure Espaço ou botão do meio para mover (Pan).",
  },
  {
    icon: "🌫️",
    title: "Névoa de Guerra (Fog)",
    description: "Oculte segredos com [F] e revele salas aos aventureiros com [R].",
  },
  {
    icon: "📺",
    title: "Visão dos Jogadores",
    description: "Abra a Player View em uma 2ª tela ou TV da sala com sincronização instantânea.",
  },
  {
    icon: "⚔️",
    title: "Dados & Combate",
    description: "Rolador de dados poliédricos [D] e rastreador de turnos de iniciativa [I].",
  },
];

export function OnboardingOverlay({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (!isOpen) return null;

  const handleDismiss = () => {
    if (dontShowAgain) {
      localStorage.setItem("mester_onboarding_dismissed", "true");
    }
    onClose();
  };

  return (
    <div className="onboarding-overlay" onClick={handleDismiss}>
      <div className="onboarding-card" onClick={(e) => e.stopPropagation()}>
        <div className="text-center">
          <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
            BEM-VINDO AO MESTER TABLETOP
          </span>
          <h2 className="mt-1.5 text-xl font-extrabold text-foreground">
            Sua Mesa Virtual de RPG Completa
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
            Ferramentas rápidas, sincronização em tempo real e visual imersivo para suas sessões.
          </p>
        </div>

        <div className="onboarding-feature-grid">
          {ONBOARDING_FEATURES.map((feature) => (
            <div key={feature.title} className="onboarding-feature-item">
              <span className="text-lg">{feature.icon}</span>
              <div>
                <h4 className="m-0 text-xs font-bold text-foreground">
                  {feature.title}
                </h4>
                <p className="mt-0.5 text-[11px] text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-primary/10 border border-primary/25 text-xs text-primary">
          <span className="text-base">⚡</span>
          <span>
            Dica: Pressione <kbd className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-[10px]">Ctrl + K</kbd> a qualquer momento para abrir a busca de ferramentas, cenas e comandos rápidos.
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="cursor-pointer"
            />
            <span>Não mostrar novamente ao abrir</span>
          </label>

          <Button
            type="button"
            variant="default"
            onClick={handleDismiss}
            className="font-bold px-5 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Começar a Mestrar 🎲
          </Button>
        </div>
      </div>
    </div>
  );
}
