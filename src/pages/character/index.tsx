import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { LuTrash2 } from "react-icons/lu";
import { uploadAsset } from "@/api/assets";
import { useSignedAssetUrls } from "@/api/assetUrls";
import { ApiError } from "@/api/client";
import { Page } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorState, ListSkeleton } from "@/components/states";
import { useAutosave } from "@/hooks/useAutosave";
import { useCharacterData } from "@/hooks/useCharacterData";
import { useOrdemCatalog } from "@/hooks/catalogQueries";
import {
  useArchiveCharacter,
  useCharacter,
  useUpdateCharacter,
} from "@/hooks/characterQueries";
import {
  PlayerCharacterSheet,
  type PlayerSheetIdentity,
} from "@/pages/character/components/PlayerCharacterSheet";

export function CharacterPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const character = useCharacter(id);
  const updateCharacter = useUpdateCharacter();
  const archiveCharacter = useArchiveCharacter();
  const sheet = useCharacterData(character.data);
  const { catalog } = useOrdemCatalog();
  const [confirming, setConfirming] = useState(false);
  const imageAssetId = character.data?.imageAssetId ?? null;
  const portraitUrls = useSignedAssetUrls([imageAssetId]);

  const [meta, setMeta] = useState<PlayerSheetIdentity>({
    name: "",
    playerName: "",
  });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!character.data || loadedFor === character.data.id) return;
    setLoadedFor(character.data.id);
    setMeta({
      name: character.data.name,
      playerName: character.data.playerName ?? "",
    });
  }, [character.data, loadedFor]);

  const metaDirty =
    character.data !== undefined &&
    (meta.name.trim() !== character.data.name ||
      meta.playerName.trim() !== (character.data.playerName ?? ""));

  useAutosave(meta, metaDirty && meta.name.trim().length > 0, (draft) => {
    updateCharacter.mutate({
      id,
      name: draft.name.trim(),
      playerName: draft.playerName.trim() || null,
    });
  });

  async function changePortrait(file: File) {
    try {
      const asset = await uploadAsset(file, file.name);
      updateCharacter.mutate({ id, imageAssetId: asset.id });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível enviar a imagem.",
      );
    }
  }

  if (character.isPending) {
    return (
      <Page
        title="Ficha"
        breadcrumbs={[{ label: "Minhas fichas", to: "/fichas" }]}
      >
        <ListSkeleton rows={4} />
      </Page>
    );
  }

  if (character.isError || !character.data) {
    return (
      <Page
        title="Ficha"
        breadcrumbs={[{ label: "Minhas fichas", to: "/fichas" }]}
      >
        <ErrorState
          message={
            character.error instanceof Error
              ? character.error.message
              : "Esta ficha não existe mais."
          }
          onRetry={() => void character.refetch()}
        />
      </Page>
    );
  }

  return (
    <Page
      title={character.data.name}
      description={
        sheet.readOnly
          ? "Esta ficha foi salva por uma versão mais nova. Recarregue a página."
          : sheet.saving
            ? "Salvando…"
            : sheet.dirty || metaDirty
              ? "Alterações pendentes"
              : "Salvo automaticamente"
      }
      breadcrumbs={[
        { label: "Minhas fichas", to: "/fichas" },
        { label: character.data.name },
      ]}
      actions={
        <Button variant="outline" onClick={() => setConfirming(true)}>
          <LuTrash2 size={14} />
          Mover para a lixeira
        </Button>
      }
    >
      <PlayerCharacterSheet
        key={character.data.id}
        sheet={sheet}
        catalog={catalog}
        identity={meta}
        onIdentityChange={setMeta}
        portraitUrl={imageAssetId ? portraitUrls.get(imageAssetId) : null}
        onPortraitChange={(file) => void changePortrait(file)}
      />

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Mover "${character.data.name}" para a lixeira?`}
        description="A ficha sai da lista e pode ser restaurada depois."
        onConfirm={() => {
          archiveCharacter.mutate(id);
          navigate("/fichas", { replace: true });
        }}
      />
    </Page>
  );
}
