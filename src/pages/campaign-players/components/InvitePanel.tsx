import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import { invitePath } from "@/helpers/pendingInvite";
import { useCreateInvite, useInvites, useRevokeInvite } from "@/hooks/memberQueries";
import { LuCheck, LuCopy, LuX } from "react-icons/lu";

interface IssuedLink {
  inviteId: string;
  url: string;
}

function inviteUrl(token: string): string {
  return new URL(invitePath(token), window.location.origin).toString();
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function InvitePanel({ campaignId }: { campaignId: string }) {
  const invites = useInvites(campaignId, true);
  const createInvite = useCreateInvite(campaignId);
  const revokeInvite = useRevokeInvite(campaignId);

  const [email, setEmail] = useState("");
  const [issued, setIssued] = useState<IssuedLink | null>(null);
  const [copied, setCopied] = useState(false);

  const pending = invites.data ?? [];

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();

    createInvite.mutate(address.length > 0 ? address : null, {
      onSuccess: (invite) => {
        const link = { inviteId: invite.id, url: inviteUrl(invite.token) };
        setIssued(link);
        setCopied(false);
        setEmail("");
        void copyToClipboard(link.url).then(setCopied);
      },
    });
  }

  async function copy() {
    if (!issued) return;
    const done = await copyToClipboard(issued.url);
    setCopied(done);
    if (!done) {
      toast.error("O navegador não deixou copiar. Selecione o link e copie à mão.");
    }
  }

  function revoke(inviteId: string) {
    revokeInvite.mutate(inviteId, {
      onSuccess: () =>
        setIssued((current) => (current?.inviteId === inviteId ? null : current)),
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="eyebrow border-b border-line-soft pb-2.5 text-ink-400">
        Convidar
      </h2>

      <p className="max-w-[62ch] text-sm text-ink-300">
        Gere um link por jogador. Quem abrir entra com a própria conta — Google,
        Discord ou e-mail — e cai direto na campanha.
      </p>

      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-60 flex-1 flex-col gap-1.5">
          <label htmlFor="invite-email" className="text-xs text-ink-400">
            Só esta conta pode usar (opcional)
          </label>
          <Input
            id="invite-email"
            type="email"
            value={email}
            placeholder="Qualquer conta com o link entra"
            maxLength={254}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Button type="submit" variant="tally" disabled={createInvite.isPending}>
          {createInvite.isPending ? "Gerando…" : "Gerar link"}
        </Button>
      </form>

      {issued ? (
        <div className="rise-in flex flex-col gap-2 rounded-lg bg-ink-900 p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <p className="text-xs text-ink-300">
            {copied ? "Link copiado. " : ""}Ele serve para uma pessoa, vale por sete
            dias e só aparece agora — se perder, gere outro.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="numeral min-w-0 flex-1 truncate rounded-md bg-ink-950 px-3 py-2 text-xs text-ink-200 shadow-recess select-all">
              {issued.url}
            </code>
            <Button type="button" variant="outline" onClick={() => void copy()}>
              {copied ? <LuCheck size={14} /> : <LuCopy size={14} />}
              {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
        </div>
      ) : null}

      {pending.length > 0 ? (
        <ul className="flex list-none flex-col p-0">
          {pending.map((invite) => (
            <li
              key={invite.id}
              className="flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-900"
            >
              <Badge variant="veil">Pendente</Badge>
              <span className="min-w-0 flex-1 truncate text-sm text-ink-300">
                {invite.email ?? "Qualquer conta"}
              </span>
              <span
                className="numeral hidden shrink-0 text-micro text-ink-400 sm:block"
                title={formatUpdatedAtTitle(invite.expiresAt)}
              >
                expira {formatUpdatedAt(invite.expiresAt)}
              </span>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={
                  invite.email
                    ? `Cancelar convite para ${invite.email}`
                    : "Cancelar convite aberto"
                }
                disabled={revokeInvite.isPending}
                onClick={() => revoke(invite.id)}
              >
                <LuX size={14} />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-400">Nenhum convite esperando resposta.</p>
      )}
    </section>
  );
}
