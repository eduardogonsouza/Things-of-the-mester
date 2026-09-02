import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { exportDocument } from "../assets/files";
import { getRecoveryDocument } from "../stores/recovery";
import { loadDocument } from "../stores/storage";
import { DownloadIcon, LogoMark, RefreshIcon } from "./Icons";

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
      <main className="app-error-boundary">
        <section className="app-error-card" aria-labelledby="app-error-title">
          <LogoMark className="app-error-logo" />
          <p className="app-error-eyebrow">RECUPERAÇÃO DA MESA</p>
          <h1 id="app-error-title">A interface encontrou um problema</h1>
          <p>
            Seu trabalho ainda pode ser recuperado. Baixe uma cópia da mesa
            antes de recarregar o aplicativo.
          </p>
          <div className="app-error-actions">
            <Button type="button" onClick={() => void this.downloadRecoveryCopy()}>
              <DownloadIcon size={18} />
              Baixar cópia da mesa
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              <RefreshIcon size={18} />
              Recarregar aplicativo
            </Button>
          </div>
          {this.state.recoveryMessage ? (
            <p className="app-error-status" role="status">
              {this.state.recoveryMessage}
            </p>
          ) : null}
        </section>
      </main>
    );
  }
}
