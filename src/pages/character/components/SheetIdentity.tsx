import { LuCamera } from "react-icons/lu";
import { Field } from "@/components/Field";
import { Input } from "@/components/Input";
import { NativeSelect } from "@/components/NativeSelect";
import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import type { CharacterData } from "@/types/character";

export interface PlayerSheetIdentity {
  name: string;
  playerName: string;
}

export interface SheetIdentityProps {
  data?: CharacterData;
  catalog: OrdemCatalog | null;
  identity?: PlayerSheetIdentity;
  disabled: boolean;
  onIdentityChange?: (identity: PlayerSheetIdentity) => void;
  onPatch: (partial: Partial<CharacterData>) => void;
  portraitUrl?: string | null;
  onPortraitChange?: (file: File) => void;
}

const COMPACT_CONTROL = "h-8 text-xs";

export function SheetIdentity({
  data,
  catalog,
  identity,
  disabled,
  onIdentityChange,
  onPatch,
  portraitUrl,
  onPortraitChange,
}: SheetIdentityProps) {
  const identityLocked = disabled || !onIdentityChange;
  const catalogLocked = disabled || !catalog;

  return (
    <header
      id="ps-identity"
      className="grid grid-cols-[112px_repeat(2,minmax(0,260px))] items-center gap-x-5 gap-y-3 border-b border-line pb-6.5 *:min-w-0 max-[820px]:grid-cols-[96px_1fr_1fr] max-[820px]:gap-4 max-[520px]:grid-cols-2"
    >
      <Portrait
        url={portraitUrl}
        onChange={disabled ? undefined : onPortraitChange}
      />
      <Field label="Personagem" htmlFor="ps-name">
        <Input
          id="ps-name"
          className={COMPACT_CONTROL}
          value={identity?.name ?? ""}
          disabled={identityLocked}
          maxLength={160}
          onChange={(event) =>
            onIdentityChange?.({
              name: event.target.value,
              playerName: identity?.playerName ?? "",
            })
          }
        />
      </Field>
      <Field label="Jogador" htmlFor="ps-player">
        <Input
          id="ps-player"
          className={COMPACT_CONTROL}
          value={identity?.playerName ?? data?.identity.player ?? ""}
          disabled={identityLocked}
          maxLength={120}
          onChange={(event) =>
            onIdentityChange?.({
              name: identity?.name ?? "",
              playerName: event.target.value,
            })
          }
        />
      </Field>
      <Field label="Origem" htmlFor="ps-origin">
        <NativeSelect
          id="ps-origin"
          className={COMPACT_CONTROL}
          value={data?.origin?.id ?? ""}
          disabled={catalogLocked}
          onChange={(event) => {
            const origin = catalog?.findOrigin(event.target.value);
            onPatch({
              origin: origin ? { id: origin.id, label: origin.name } : null,
            });
          }}
        >
          <option value="">—</option>
          {catalog?.origins.map((origin) => (
            <option key={origin.id} value={origin.id}>
              {origin.name}
            </option>
          ))}
          {data?.origin && !catalog?.findOrigin(data.origin.id) && (
            <option value={data.origin.id}>{data.origin.label}</option>
          )}
        </NativeSelect>
      </Field>
      <Field label="Classe" htmlFor="ps-class">
        <NativeSelect
          id="ps-class"
          className={COMPACT_CONTROL}
          value={data?.klass?.id ?? ""}
          disabled={catalogLocked}
          onChange={(event) => {
            const found = catalog?.findClass(event.target.value);
            onPatch({
              klass: found ? { id: found.id, label: found.name } : null,
            });
          }}
        >
          <option value="">—</option>
          {catalog?.classes.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
          {data?.klass && !catalog?.findClass(data.klass.id) && (
            <option value={data.klass.id}>{data.klass.label}</option>
          )}
        </NativeSelect>
      </Field>
    </header>
  );
}

function Portrait({
  url,
  onChange,
}: {
  url?: string | null;
  onChange?: (file: File) => void;
}) {
  return (
    <div className="relative row-span-2 h-32 w-28 overflow-hidden rounded-[5px] border border-line-strong bg-ink-900 max-[820px]:h-30 max-[820px]:w-24 max-[520px]:col-span-full max-[520px]:row-auto max-[520px]:h-24 max-[520px]:w-20">
      {url ? (
        <img
          src={url}
          alt="Foto do personagem"
          className="size-full object-cover"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-2.5 text-center text-ink-400">
          <LuCamera className="size-6.25" />
          <span className="text-[10px]">Foto do personagem</span>
        </div>
      )}
      {onChange && (
        <label className="absolute inset-x-0 bottom-0 flex cursor-pointer items-center justify-center gap-1.25 bg-ink-950 px-1 py-2 text-[10px] focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-tally-400">
          <LuCamera />
          <span>{url ? "Trocar foto" : "Adicionar foto"}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Foto do personagem"
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onChange(file);
              event.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
