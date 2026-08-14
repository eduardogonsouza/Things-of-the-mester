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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CloudUploadIcon } from "../components/Icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ApiError } from "../api/client";
import { listCampaigns } from "../api/campaigns";
import { uploadCampaign } from "../api/guest";
import { putSnapshot } from "../api/sync";
import { createTabletop } from "../api/tabletops";
import type { Campaign } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { env } from "../config/env";
import { localTabletopStore } from "../stores/tabletopStore";
import { prepareSnapshotForSync } from "../sync/assetPipeline";
import { pushLibraryToAccount } from "../sync/libraryPipeline";

/**
 * Envia a mesa local do convidado para uma conta.
 *
 * O plano original descrevia "subir campanha", com o convidado tendo varias
 * campanhas locais. Como o modo convidado passou a ser uma mesa unica e
 * rapida, o fluxo vira "subir esta mesa": cria uma campanha nova na conta e
 * coloca a mesa dentro dela.
 *
 * A mesa local **nao e apagada** depois do envio. Quem estava so
 * experimentando continua com ela no navegador, e um envio que falhou pela
 * metade nao deixa a pessoa sem nada.
 */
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

  /**
   * A chave de idempotencia acompanha o conteudo: repetir o envio depois de
   * uma queda de rede reaproveita o resultado no servidor, mas mudar o nome
   * e um envio diferente e precisa de uma chave nova — o servidor recusa a
   * mesma chave com outro conteudo.
   */
  const idempotencyKey = useRef(crypto.randomUUID());
  useEffect(() => {
    idempotencyKey.current = crypto.randomUUID();
  }, [campaignName, tabletopName]);

  // Sugere nomes a partir do titulo que a pessoa ja deu para a mesa.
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

      // Reaproveita o mesmo pipeline da sincronizacao: as imagens embutidas
      // sobem como assets e o snapshot viaja com referencias `asset://`.
      const snapshot = await prepareSnapshotForSync(document);

      let destination: string;

      if (target === "existing") {
        if (!selectedCampaignId) {
          toast.error("Escolha uma campanha de destino.");
          return;
        }

        // A campanha ja existe, entao o caminho e o mesmo de qualquer mesa da
        // conta: cria a mesa vazia e sobe o snapshot em seguida. O endpoint de
        // upload de convidado nao serve aqui — ele sempre cria uma campanha.
        const tabletop = await createTabletop(selectedCampaignId, {
          name: tabletopName.trim(),
        });

        try {
          await putSnapshot(tabletop.id, tabletop.revision, snapshot);
        } catch (cause) {
          // A mesa ficou criada e vazia. Dizer isso e melhor do que um erro
          // generico: a pessoa encontra a mesa na campanha e sabe por que ela
          // esta em branco.
          toast.error(
            cause instanceof ApiError
              ? `A mesa "${tabletop.name}" foi criada na campanha, mas o conteúdo não subiu: ${cause.message}`
              : `A mesa "${tabletop.name}" foi criada na campanha, mas o conteúdo não subiu.`,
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

      // Os itens da biblioteca da mesa entram no catalogo da conta junto com
      // ela. Sem isto, so chegariam na primeira sincronizacao seguinte, e
      // quem enviasse a mesa e nao a editasse ficaria com a biblioteca vazia.
      //
      // Roda depois do envio e sem derrubar o fluxo em caso de erro: a mesa
      // ja esta salva, e a sincronizacao seguinte tentaria de novo.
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
    tabletopName.trim().length > 0 &&
    (target === "existing"
      ? selectedCampaignId !== null
      : campaignName.trim().length > 0);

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
            className="tabletop-exit-button"
            // O rotulo visivel some em telas estreitas, e um `<span>` oculto
            // por CSS nao entra no nome acessivel. Sem isto, leitores de tela
            // anunciariam o texto do `title`, que e uma explicacao e nao um
            // nome de comando.
            aria-label="Salvar na conta"
            title="Guardar esta mesa em uma conta, com sincronização na nuvem"
          />
        }
      >
        <CloudUploadIcon size={20} />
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
            <div className="guest-upload-success" role="status">
              <CloudUploadIcon size={28} />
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
                  Usar campanha existente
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
            <div className="space-y-2">
              <Label htmlFor="tabletopName">Nome da mesa</Label>
              <Input
                id="tabletopName"
                maxLength={120}
                value={tabletopName}
                onChange={(event) => setTabletopName(event.target.value)}
              />
            </div>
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
