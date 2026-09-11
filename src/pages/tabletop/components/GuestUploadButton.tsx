import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/AlertDialog";
import { Button } from "@/components/Button";
import { LuCloudUpload } from "react-icons/lu";
import { Input } from "@/components/Input";
import { Label } from "@/components/Label";
import { ScrollArea } from "@/components/ScrollArea";
import { ApiError } from "@/api/client";
import { listCampaigns } from "@/api/campaigns";
import { uploadCampaign } from "@/api/guest";
import { putSnapshot } from "@/api/sync";
import { getCampaignTabletop } from "@/api/tabletops";
import type { Campaign } from "@/types/api";
import { useAuth } from "@/components/AuthProvider";
import { env } from "@/helpers/env";
import { localTabletopStore } from "@/stores/tabletopStore";
import { prepareSnapshotForSync } from "@/stores/sync/assetPipeline";
import { pushLibraryToAccount } from "@/stores/sync/libraryPipeline";

export function GuestUploadButton() {
  const navigate = useNavigate();
  const { status } = useAuth();

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<"new" | "existing">("new");
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [campaignsError, setCampaignsError] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    null,
  );
  const [campaignName, setCampaignName] = useState("");
  const [tabletopName, setTabletopName] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{
    scenes: number;
    tokens: number;
    objects: number;
    bytes: number;
  } | null>(null);
  const [createdPath, setCreatedPath] = useState<string | null>(null);

  const idempotencyKey = useRef(crypto.randomUUID());
  useEffect(() => {
    idempotencyKey.current = crypto.randomUUID();
  }, [campaignName, tabletopName]);

  useEffect(() => {
    if (!open) return;

    void localTabletopStore.load().then((document) => {
      const title = document?.title?.trim();
      setTabletopName((current) => current || title || "Minha mesa");
      setCampaignName((current) => current || title || "Minha campanha");
      if (document) {
        const scenes = document.scenes.length;
        const tokens = document.scenes.reduce((total, scene) => total + scene.tokens.length, 0);
        const objects = document.scenes.reduce((total, scene) => total + scene.objects.length, 0);
        setSummary({ scenes, tokens, objects, bytes: new Blob([JSON.stringify(document)]).size });
      }
    });
  }, [open]);

  useEffect(() => {
    if (!open || status !== "authenticated") return;

    let active = true;
    setCampaignsError(false);

    void listCampaigns()
      .then((list) => {
        if (!active) return;
        setCampaigns(list);
        setSelectedCampaignId((current) => current ?? list[0]?.id ?? null);
      })
      .catch(() => {
        if (active) setCampaignsError(true);
      });

    return () => {
      active = false;
    };
  }, [open, status]);

  if (!env.remoteEnabled) {
    return null;
  }

  async function handleUpload() {
    if (busy) return;

    setBusy(true);
    try {
      const document = await localTabletopStore.load();
      if (!document) {
        toast.error("Não há nenhuma mesa local para enviar.");
        return;
      }

      const snapshot = await prepareSnapshotForSync(document);

      let destination: string;

      if (target === "existing") {
        if (!selectedCampaignId) {
          toast.error("Escolha uma campanha de destino.");
          return;
        }

        const tabletop = await getCampaignTabletop(selectedCampaignId);

        try {
          await putSnapshot(tabletop.id, tabletop.revision, snapshot);
        } catch (cause) {
          toast.error(
            cause instanceof ApiError
              ? `O conteúdo não substituiu a mesa "${tabletop.name}": ${cause.message}`
              : `O conteúdo não substituiu a mesa "${tabletop.name}".`,
          );
          return;
        }

        destination = `/tabletop/${tabletop.id}`;
      } else {
        const result = await uploadCampaign(
          {
            campaign: { name: campaignName.trim() },
            tabletops: [{ name: tabletopName.trim(), snapshot }],
          },
          idempotencyKey.current,
        );

        const created = result.tabletops[0];
        destination = created
          ? `/tabletop/${created.id}`
          : `/campaigns/${result.campaign.id}`;
      }

      try {
        await pushLibraryToAccount(document);
      } catch {
        toast.warning(
          "A mesa foi enviada, mas os itens da biblioteca ainda não. Eles serão enviados na próxima sincronização.",
        );
      }

      setCreatedPath(destination);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível enviar a mesa.",
      );
    } finally {
      setBusy(false);
    }
  }

  const authenticated = status === "authenticated";
  const canSubmit =
    authenticated &&
    !busy &&
    (target === "existing"
      ? selectedCampaignId !== null
      : campaignName.trim().length > 0 && tabletopName.trim().length > 0);

  return (
    <AlertDialog open={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) setCreatedPath(null);
    }}>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            aria-label="Salvar na conta"
            title="Guardar esta mesa em uma conta, com sincronização na nuvem"
          />
        }
      >
        <LuCloudUpload size={20} />
        <span>Salvar na conta</span>
      </AlertDialogTrigger>

      <AlertDialogContent>
        {createdPath ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Mesa salva na sua conta</AlertDialogTitle>
              <AlertDialogDescription>
                A cópia na nuvem foi criada e sua versão local continua intacta neste navegador.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex items-start gap-3 rounded-md border border-signal-500/30 bg-signal-soft p-4 text-sm text-ink-200 [&_svg]:mt-0.5 [&_svg]:text-signal-500" role="status">
              <LuCloudUpload size={28} />
              <p>Envio concluído com sucesso.</p>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Continuar nesta mesa</AlertDialogCancel>
              <Button type="button" onClick={() => void navigate(createdPath)}>
                Abrir mesa criada
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
        <AlertDialogHeader>
          <AlertDialogTitle>Salvar esta mesa em uma conta</AlertDialogTitle>
          <AlertDialogDescription>
            {authenticated
              ? "A mesa e as imagens serão copiadas para a sua conta. A cópia local continua neste navegador."
              : "Você precisa entrar em uma conta antes de enviar. Sua mesa continua salva neste navegador."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {authenticated ? (
          <div className="space-y-4">
            {summary ? (
              <dl className="guest-upload-summary">
                <div><dt>Cenas</dt><dd>{summary.scenes}</dd></div>
                <div><dt>Tokens</dt><dd>{summary.tokens}</dd></div>
                <div><dt>Objetos</dt><dd>{summary.objects}</dd></div>
                <div><dt>Tamanho</dt><dd>{summary.bytes < 1_048_576 ? `${Math.ceil(summary.bytes / 1024)} KB` : `${(summary.bytes / 1_048_576).toFixed(1)} MB`}</dd></div>
              </dl>
            ) : null}
            <div className="space-y-2">
              <span className="guest-upload-legend">Destino</span>
              <div className="guest-upload-choice" role="radiogroup" aria-label="Destino da mesa">
                <Button
                  type="button"
                  role="radio"
                  aria-checked={target === "new"}
                  variant={target === "new" ? "secondary" : "ghost"}
                  onClick={() => setTarget("new")}
                >
                  Criar campanha
                </Button>
                <Button
                  type="button"
                  role="radio"
                  aria-checked={target === "existing"}
                  variant={target === "existing" ? "secondary" : "ghost"}
                  onClick={() => setTarget("existing")}
                >
                  Substituir mesa existente
                </Button>
              </div>
            </div>

            {target === "new" ? (
              <div className="space-y-2">
                <Label htmlFor="campaignName">Nome da campanha</Label>
                <Input
                  id="campaignName"
                  maxLength={120}
                  value={campaignName}
                  onChange={(event) => setCampaignName(event.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <span className="guest-upload-legend">Campanha</span>
                {campaignsError ? (
                  <p className="guest-upload-empty" role="status">
                    Não foi possível carregar suas campanhas.
                  </p>
                ) : campaigns === null ? (
                  <p className="guest-upload-empty" role="status">
                    Carregando campanhas…
                  </p>
                ) : campaigns.length === 0 ? (
                  <p className="guest-upload-empty" role="status">
                    Você ainda não tem campanhas. Escolha “Criar campanha”.
                  </p>
                ) : (
                  <ScrollArea className="guest-upload-campaigns">
                    <div role="radiogroup" aria-label="Campanha de destino">
                      {campaigns.map((campaign) => (
                        <Button
                          key={campaign.id}
                          type="button"
                          role="radio"
                          aria-checked={selectedCampaignId === campaign.id}
                          variant={
                            selectedCampaignId === campaign.id
                              ? "secondary"
                              : "ghost"
                          }
                          className="guest-upload-campaign"
                          onClick={() => setSelectedCampaignId(campaign.id)}
                        >
                          <span>{campaign.name}</span>
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            )}
            {target === "new" ? (
              <div className="space-y-2">
                <Label htmlFor="tabletopName">Nome da mesa</Label>
                <Input
                  id="tabletopName"
                  maxLength={120}
                  value={tabletopName}
                  onChange={(event) => setTabletopName(event.target.value)}
                />
              </div>
            ) : (
              <p className="guest-upload-empty" role="status">
                O conteúdo atual da mesa desta campanha será substituído.
              </p>
            )}
          </div>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          {authenticated ? (
            <Button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleUpload()}
            >
              {busy ? "Enviando..." : "Enviar para a conta"}
            </Button>
          ) : (
            <Button type="button" onClick={() => void navigate("/")}>
              Entrar em uma conta
            </Button>
          )}
        </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
