import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { login, register } from "../api/auth";
import { ApiError } from "../api/client";
import { env } from "../config/env";
import { CenteredCard } from "./AppShell";

/**
 * Entrada do aplicativo.
 *
 * O e-mail e apenas o identificador da conta: nenhuma mensagem e enviada para
 * ele em momento algum. Quem prova a identidade e o codigo do autenticador, na
 * tela seguinte.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"login" | "register" | null>(null);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy("login");
    try {
      // A resposta e igual para conta existente ou nao, entao seguir para o
      // desafio nao significa que o e-mail esta cadastrado.
      await login(email);
      void navigate("/auth/totp-challenge", { state: { email } });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Nao foi possivel iniciar a entrada.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRegister() {
    if (busy || email.trim().length === 0) {
      toast.error("Informe o e-mail para criar a conta.");
      return;
    }

    setBusy("register");
    try {
      const enrollment = await register(email);
      void navigate("/auth/totp-setup", { state: { email, enrollment } });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Nao foi possivel criar a conta.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Mester Tabletop</CardTitle>
          <CardDescription>
            {env.remoteEnabled
              ? "Informe o e-mail da conta. A confirmacao acontece pelo aplicativo autenticador; nenhuma mensagem e enviada por e-mail."
              : "Este aplicativo esta configurado apenas para uso local."}
          </CardDescription>
        </CardHeader>

        {env.remoteEnabled ? (
          <>
            <CardContent>
              <form className="space-y-4" onSubmit={handleLogin}>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="mestre@exemplo.com"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Button type="submit" disabled={busy !== null}>
                    {busy === "login" ? "Entrando..." : "Entrar"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void handleRegister()}
                  >
                    {busy === "register" ? "Criando..." : "Criar conta"}
                  </Button>
                </div>
              </form>
            </CardContent>

            <Separator />
          </>
        ) : null}

        <CardFooter className="flex-col items-stretch gap-3 pt-6">
          <Button
            variant={env.remoteEnabled ? "ghost" : "default"}
            onClick={() => void navigate("/guest")}
          >
            Abrir uma mesa rapida
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Vai direto para a mesa, sem cadastro. Uma mesa so, guardada apenas
            neste navegador e disponivel sem conexao.
          </p>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
