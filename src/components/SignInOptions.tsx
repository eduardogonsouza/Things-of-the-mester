import { useState, type ReactNode } from "react";
import { FaDiscord } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { MdOutlineMail } from "react-icons/md";
import { useAuth, type OAuthProvider } from "@/components/AuthProvider";
import { Button } from "@/components/Button";
import { EmailAuthForm } from "@/components/EmailAuthForm";
import { describeAuthError } from "@/helpers/auth/errors";

interface ProviderButton {
  id: OAuthProvider;
  label: string;
  busyLabel: string;
  icon: ReactNode;
}

const PROVIDERS: ProviderButton[] = [
  {
    id: "google",
    label: "Continuar com Google",
    busyLabel: "Abrindo o Google…",
    icon: <FcGoogle size={17} aria-hidden="true" />,
  },
  {
    id: "discord",
    label: "Continuar com Discord",
    busyLabel: "Abrindo o Discord…",
    icon: <FaDiscord size={17} color="#5865F2" aria-hidden="true" />,
  },
];

export function SignInOptions({
  returnTo,
  chooseAccount = false,
  onSignedIn,
}: {
  returnTo: string;
  chooseAccount?: boolean;
  onSignedIn?: () => void;
}) {
  const { signInWithProvider } = useAuth();
  const [emailOpen, setEmailOpen] = useState(false);
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleProvider(provider: OAuthProvider) {
    if (busy) return;
    setBusy(provider);
    setFormError(null);
    try {
      await signInWithProvider(provider, { returnTo, chooseAccount });
    } catch (error) {
      setFormError(
        describeAuthError(error, "Não foi possível entrar com esse provedor."),
      );
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {PROVIDERS.map((provider) => (
          <Button
            key={provider.id}
            type="button"
            variant="outline"
            size="lg"
            className="justify-start gap-3"
            disabled={busy !== null}
            onClick={() => void handleProvider(provider.id)}
          >
            {provider.icon}
            {busy === provider.id ? provider.busyLabel : provider.label}
          </Button>
        ))}
        {emailOpen ? null : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="justify-start gap-3"
            disabled={busy !== null}
            onClick={() => setEmailOpen(true)}
          >
            <MdOutlineMail size={17} aria-hidden="true" />
            Continuar com e-mail
          </Button>
        )}
      </div>

      {formError ? (
        <p
          role="alert"
          className="rounded-md border border-alarm-500/40 bg-alarm-soft px-3 py-2 text-sm text-alarm-400"
        >
          {formError}
        </p>
      ) : null}

      {emailOpen ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3" role="separator">
            <span className="h-px flex-1 bg-line-soft" />
            <span className="eyebrow text-ink-500">e-mail</span>
            <span className="h-px flex-1 bg-line-soft" />
          </div>
          <EmailAuthForm returnTo={returnTo} onSignedIn={onSignedIn} />
        </div>
      ) : null}
    </div>
  );
}
