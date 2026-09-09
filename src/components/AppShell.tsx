import { useMemo, type CSSProperties } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import { useAuth } from "@/components/AuthProvider";
import { LuChevronRight, LuFolderOpen, LuLibrary, LuLogOut, LuMap, LuSettings, LuTrash2 } from "react-icons/lu";
import { LogoMark } from "@/components/LogoMark";
import { usePreferences } from "@/hooks/usePreferences";
import { useShortcuts } from "@/hooks/useShortcuts";

export { PageShell as Page, type PageShellProps as PageProps } from "@/components/PageShell";

const navigation = [
  { to: "/campaigns", label: "Campanhas", icon: LuFolderOpen },
  { to: "/library", label: "Biblioteca", icon: LuLibrary },
  { to: "/guest", label: "Mesa local", icon: LuMap },
] as const;

const systemNavigation = [
  { to: "/lixeira", label: "Lixeira", icon: LuTrash2 },
] as const;

function railLinkClass(isActive: boolean, compact: boolean) {
  return [
    "group relative flex h-10 min-w-10 shrink-0 items-center justify-center rounded-md text-sm transition-colors md:h-9 md:min-w-0",
    compact ? "md:justify-center md:px-0" : "md:justify-start md:gap-3 md:px-3",
    isActive
      ? "tally-bar bg-ink-800 font-semibold text-paper before:rounded-l-md max-md:before:hidden"
      : "text-ink-300 hover:bg-ink-850 hover:text-paper",
  ].join(" ");
}

export function AppShell() {
  const { email, signOut } = useAuth();
  const navigate = useNavigate();
  const { preferences, update } = usePreferences();
  const compact = preferences.railCollapsed;
  const initial = (email?.trim()[0] ?? "M").toUpperCase();
  const labelClass = compact ? "hidden" : "hidden md:inline";

  const shortcuts = useMemo(
    () => [
      { key: "g", handler: () => navigate("/campaigns") },
      { key: "b", handler: () => navigate("/library") },
      { key: ",", handler: () => navigate("/settings") },
      { key: "[", handler: () => update({ railCollapsed: !compact }) },
    ],
    [navigate, update, compact],
  );

  useShortcuts(shortcuts);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-ink-950 md:grid md:grid-cols-[auto_minmax(0,1fr)]">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>

      <aside
        style={
          {
            "--rail-w": compact ? "var(--rail-width-compact)" : "var(--rail-width)",
          } as CSSProperties
        }
        className="order-2 flex w-full shrink-0 items-center gap-1 overflow-x-auto border-t border-line-soft bg-ink-900 px-2 py-2 md:order-1 md:col-start-1 md:h-dvh md:w-(--rail-w) md:flex-col md:items-stretch md:gap-6 md:overflow-x-visible md:border-t-0 md:border-r md:px-3 md:py-4 md:transition-[width] md:duration-200"
      >
        <Link
          to="/campaigns"
          aria-label="Mester"
          className={`hidden h-9 items-center rounded-md md:flex ${
            compact ? "justify-center" : "gap-2.5 px-2"
          }`}
        >
          <LogoMark size={20} className="text-paper" />
          {compact ? null : (
            <span className="font-cond text-base leading-none font-bold tracking-[0.24em] text-paper uppercase">
              Mester
            </span>
          )}
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 md:flex-col md:items-stretch md:gap-0.5"
        >
          {compact ? null : (
            <p className="eyebrow mb-2 hidden px-3 text-ink-500 md:block">Sua mesa</p>
          )}
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={({ isActive }) => railLinkClass(isActive, compact)}
            >
              <Icon size={17} />
              <span className={labelClass}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 md:mt-auto md:ml-0 md:flex-col md:items-stretch md:gap-0.5">
          {compact ? null : (
            <p className="eyebrow mb-2 hidden px-3 text-ink-500 md:block">Sistema</p>
          )}
          {systemNavigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={({ isActive }) => railLinkClass(isActive, compact)}
            >
              <Icon size={17} />
              <span className={labelClass}>{label}</span>
            </NavLink>
          ))}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={`Conta${email ? ` de ${email}` : ""}`}
                  title={email ?? "Conta"}
                  className={`flex h-10 shrink-0 items-center justify-center rounded-md border border-line-soft bg-ink-850 px-1.5 text-left transition-colors hover:border-line-strong md:mt-2 md:h-11 ${
                    compact
                      ? "md:justify-center md:px-0"
                      : "md:justify-start md:gap-2.5 md:px-2"
                  }`}
                />
              }
            >
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 place-items-center rounded-sm bg-tally-500 font-cond text-sm font-bold text-tally-ink"
              >
                {initial}
              </span>
              {compact ? null : (
                <span className="hidden min-w-0 flex-col md:flex">
                  <span className="text-xs font-semibold text-paper">Minha conta</span>
                  <span className="truncate text-micro text-ink-400">
                    {email ?? "Perfil"}
                  </span>
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{email ?? "Perfil do mestre"}</DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/settings")}>
                <LuSettings size={15} />
                Configurações
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  void signOut();
                  navigate("/", { replace: true });
                }}
              >
                <LuLogOut size={15} />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            aria-label={compact ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!compact}
            onClick={() => update({ railCollapsed: !compact })}
            className="mt-1 hidden h-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-850 hover:text-paper md:flex"
          >
            <LuChevronRight
              size={15}
              style={{
                transform: compact ? "none" : "rotate(180deg)",
                transition: "transform 180ms var(--ease-cine)",
              }}
            />
          </button>
        </div>
      </aside>

      <div className="order-1 min-h-0 flex-1 overflow-y-auto md:order-2 md:col-start-2 md:h-dvh">
        <Outlet />
      </div>
    </div>
  );
}
