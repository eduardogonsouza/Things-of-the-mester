import { Field } from "@/components/Field";
import { Input } from "@/components/Input";
import { Textarea } from "@/components/Textarea";
import type { WizardDraft } from "@/helpers/character/draft";
import type { CharacterIdentity } from "@/types/character";

const PROSE_FIELDS: Array<{
  key: keyof Omit<CharacterIdentity, "player">;
  label: string;
  placeholder: string;
}> = [
  {
    key: "appearance",
    label: "Aparência",
    placeholder: "Gênero, idade, descrição física…",
  },
  {
    key: "personality",
    label: "Personalidade",
    placeholder: "Traços marcantes, opiniões, ideais…",
  },
  {
    key: "background",
    label: "Histórico",
    placeholder: "Infância, família, contato com o Paranormal…",
  },
  {
    key: "objective",
    label: "Objetivo",
    placeholder: "Por que ele faz parte da Ordem? Por que luta contra o Outro Lado?",
  },
];

export function StepFinishing({
  draft,
  onChange,
}: {
  draft: WizardDraft;
  onChange: (draft: WizardDraft) => void;
}) {
  function setIdentity(key: keyof CharacterIdentity, value: string) {
    onChange({ ...draft, identity: { ...draft.identity, [key]: value } });
  }

  return (
    <div className="flex max-w-[76ch] flex-col gap-5">
      <p className="text-sm leading-relaxed text-ink-200">
        Até aqui você definiu as características mecânicas da ficha — mas um bom
        personagem é mais do que apenas números. Nada nesta etapa é obrigatório, e tudo
        pode ser preenchido depois, na ficha.
      </p>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
        <Field label="Personagem" htmlFor="character-name">
          <Input
            id="character-name"
            value={draft.name}
            placeholder="Nome do personagem"
            maxLength={160}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </Field>

        <Field label="Jogador" htmlFor="character-player">
          <Input
            id="character-player"
            value={draft.identity.player}
            placeholder="Nome de quem joga"
            maxLength={120}
            onChange={(event) => setIdentity("player", event.target.value)}
          />
        </Field>
      </div>

      {PROSE_FIELDS.map((field) => (
        <Field key={field.key} label={field.label} htmlFor={`character-${field.key}`}>
          <Textarea
            id={`character-${field.key}`}
            rows={4}
            value={draft.identity[field.key]}
            placeholder={field.placeholder}
            onChange={(event) => setIdentity(field.key, event.target.value)}
          />
        </Field>
      ))}
    </div>
  );
}
