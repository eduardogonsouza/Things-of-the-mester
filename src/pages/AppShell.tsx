import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "../auth/AuthProvider";
import {
  FolderOpenIcon,
  ChevronRightIcon,
  LibraryIcon,
  MapIcon,
  LogoutIcon,
  RefreshIcon,
  SettingsIcon,
  UserIcon,
} from "../components/Icons";

const navigation = [
  { to: "/dashboard", label: "Campanhas", icon: FolderOpenIcon },
  { to: "/library", label: "Biblioteca", icon: LibraryIcon },
  { to: "/guest", label: "Mesa local", icon: MapIcon },
] as const;

export function AccountRail({ compact = false, expanded = false }: { compact?: boolean; expanded?: boolean }) {
  const links = (
    <>
      {navigation.map(({ to, label, icon: Icon }) => (
        <Tooltip key={to}>
          <TooltipTrigger
            render={
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `account-rail-link${isActive ? " is-active" : ""}`
                }
                aria-label={label}
              />
            }
          >
            <Icon size={20} />
            {!compact ? <span aria-hidden={!expanded}>{label}</span> : null}
          </TooltipTrigger>
          <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
      ))}
    </>
  );

  return compact ? (
    <div className="account-rail-compact" role="group" aria-label="Atalhos da conta">
      {links}
    </div>
  ) : (
    <nav className="account-rail-nav" aria-label="Navegação principal">
      {links}
    </nav>
  );
}

export function AppShell() {
  const { email, signOut } = useAuth();
  const navigate = useNavigate();
  const [railExpanded, setRailExpanded] = useState(false);
  const profileInitial = (email?.trim()[0] ?? "M").toUpperCase();

  return (
    <div className={`account-shell${railExpanded ? " is-rail-expanded" : ""}`}>
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <aside className="account-rail">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="account-profile-trigger"
                aria-label={`Menu da conta${email ? ` de ${email}` : ""}`}
                title={email ?? "Conta"}
              />
            }
          >
            <span className="account-user" aria-hidden="true">{profileInitial}</span>
            <span className="account-profile-copy">
              <b>Minha conta</b>
              <small>{email ?? "Perfil"}</small>
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="account-profile-menu">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <span>Conta</span>
                <small>{email ?? "Perfil do Mester"}</small>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/profile")}>
              <UserIcon size={17} />
              Ver perfil
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <SettingsIcon size={17} />
              Configurações
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
                onClick={() => {
                  void signOut();
                  navigate("/", { replace: true });
                }}
              >
              <LogoutIcon size={17} />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AccountRail expanded={railExpanded} />
        <button
          type="button"
          className="account-rail-toggle"
          aria-label={railExpanded ? "Recolher menu lateral" : "Expandir menu lateral"}
          aria-expanded={railExpanded}
          onClick={() => setRailExpanded((current) => !current)}
        >
          <ChevronRightIcon size={18} />
          <span>{railExpanded ? "Recolher menu" : "Expandir menu"}</span>
        </button>
      </aside>
      <div className="account-scroll">
        <Outlet />
      </div>
    </div>
  );
}

export interface PageShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  children: ReactNode;
}

export function PageShell({
  title,
  description,
  actions,
  breadcrumbs,
  children,
}: PageShellProps) {
  const location = useLocation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [location.pathname]);

  return (
    <main id="main-content" className="account-main">
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav className="account-breadcrumb" aria-label="Caminho da página">
          <ol>
            {breadcrumbs.map((entry, index) => (
              <li key={`${entry.label}-${index}`}>
                {entry.to ? <Link to={entry.to}>{entry.label}</Link> : <span>{entry.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <header className="account-page-header">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
          {description ? <p>{description}</p> : null}
        </div>
        {actions ? <div className="account-page-actions">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

export function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page" id="main-content">
      <a className="skip-link" href="#auth-card">Pular para o formulário</a>
      <div id="auth-card" className="auth-card-wrap">{children}</div>
    </main>
  );
}

export function LoadingState({ variant = "grid" }: { variant?: "grid" | "list" }) {
  return (
    <div className={`state-loading is-${variant}`} role="status" aria-label="Carregando conteúdo">
      {Array.from({ length: variant === "grid" ? 6 : 4 }, (_, index) => (
        <div className="state-loading-item" key={index}>
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
      <span className="sr-only">Carregando…</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <section className="state-panel is-error" role="alert">
      <span className="state-panel-icon" aria-hidden="true">!</span>
      <div>
        <h2>Não foi possível carregar</h2>
        <p>{message}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry}>
          <RefreshIcon size={16} />
          Tentar novamente
        </Button>
      ) : null}
    </section>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="state-panel is-empty">
      <span className="state-panel-icon" aria-hidden="true">{icon ?? "＋"}</span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {action}
    </section>
  );
}

export function StateMessage({
  loading,
  error,
  empty,
  emptyMessage,
  onRetry,
  emptyAction,
}: {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyMessage?: string;
  onRetry?: () => void;
  emptyAction?: ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) {
    return (
      <EmptyState
        title="Nada por aqui ainda"
        description={emptyMessage ?? "Crie o primeiro item para começar."}
        action={emptyAction}
      />
    );
  }
  return null;
}
