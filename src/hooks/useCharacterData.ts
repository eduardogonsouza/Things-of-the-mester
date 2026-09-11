import { useCallback, useEffect, useRef, useState } from "react";
import { useAutosave } from "@/hooks/useAutosave";
import { useSaveCharacterData } from "@/hooks/characterQueries";
import { normalizeCharacter } from "@/helpers/character/normalize";
import { stableSignature } from "@/helpers/stableSignature";
import type { Character } from "@/types/api";
import type { CharacterData } from "@/types/character";

export interface CharacterDataState {
  data: CharacterData;
  readOnly: boolean;
  dirty: boolean;
  saving: boolean;
  update: (next: CharacterData) => void;
  patch: (partial: Partial<CharacterData>) => void;
}

export function useCharacterData(character: Character | undefined): CharacterDataState {
  const saveData = useSaveCharacterData(character?.id ?? "");
  const [state, setState] = useState(() => normalizeCharacter(character?.data));
  const loadedFor = useRef<string | null>(null);
  const revision = useRef(character?.revision ?? 0);
  const queued = useRef<CharacterData | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!character || loadedFor.current === character.id) return;
    loadedFor.current = character.id;
    revision.current = character.revision;
    setState(normalizeCharacter(character.data));
  }, [character]);

  const send = useCallback(
    (draft: CharacterData) => {
      if (inFlight.current) {
        queued.current = draft;
        return;
      }

      inFlight.current = true;
      saveData.mutate(
        { expectedRevision: revision.current, data: draft },
        {
          onSuccess: (saved) => {
            revision.current = saved.revision;
          },
          onSettled: () => {
            inFlight.current = false;
            const next = queued.current;
            queued.current = null;
            if (next) send(next);
          },
        },
      );
    },
    [saveData],
  );

  const serverSignature = character
    ? stableSignature(normalizeCharacter(character.data).data)
    : null;
  const dirty =
    !state.readOnly &&
    serverSignature !== null &&
    stableSignature(state.data) !== serverSignature;

  useAutosave(state.data, dirty, send);

  const update = useCallback((next: CharacterData) => {
    setState((current) => ({ ...current, data: next }));
  }, []);

  const patch = useCallback(
    (partial: Partial<CharacterData>) => {
      setState((current) => ({ ...current, data: { ...current.data, ...partial } }));
    },
    [],
  );

  return {
    data: state.data,
    readOnly: state.readOnly,
    dirty,
    saving: saveData.isPending,
    update,
    patch,
  };
}
