import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { exportDocument } from "@/helpers/assets/files";
import { getRecoveryDocument } from "@/stores/recovery";
import { loadDocument } from "@/stores/storage";
import { LuDownload, LuRefreshCw } from "react-icons/lu";
import { LogoMark } from "@/components/LogoMark";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
  recoveryMessage: string | null;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    error: null,
    recoveryMessage: null,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error, recoveryMessage: null };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Falha irrecuperável na interface", error, info.componentStack);
  }

  private downloadRecoveryCopy = async (): Promise<void> => {
    try {
      const document = getRecoveryDocument() ?? (await loadDocument());
      if (!document) {
        this.setState({
          recoveryMessage: "Nenhuma mesa salva foi encontrada neste navegador.",
        });
        return;
      }

      exportDocument(document, `${document.title || "mesa"}-recuperada`);
      this.setState({ recoveryMessage: "Cópia de recuperação baixada." });
    } catch {
      this.setState({
        recoveryMessage: "Não foi possível preparar a cópia de recuperação.",
      });
    }
  };

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <main className="grid min-h-dvh place-items-center bg-ink-950 p-6">
        <section
          aria-labelledby="app-error-title"
          className="tally-bar flex w-full max-w-lg flex-col gap-5 rounded-lg border border-line bg-ink-900 py-7 pr-7 pl-8 shadow-pop"
        >
          <LogoMark size={22} className="text-paper" />
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-tally-400">Recuperação da mesa</p>
            <h1
              id="app-error-title"
              className="font-cond text-2xl font-bold tracking-[0.01em] text-paper uppercase"
            >
              A interface encontrou um problema
            </h1>
            <p className="text-sm text-ink-300">
              Seu trabalho ainda pode ser recuperado. Baixe uma cópia da mesa antes de
              recarregar o aplicativo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="tally"
              onClick={() => void this.downloadRecoveryCopy()}
            >
              <LuDownload size={15} />
              Baixar cópia da mesa
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              <LuRefreshCw size={15} />
              Recarregar aplicativo
            </Button>
          </div>
          {this.state.recoveryMessage ? (
            <p className="text-sm text-ink-400" role="status">
              {this.state.recoveryMessage}
            </p>
          ) : null}
        </section>
      </main>
    );
  }
}
