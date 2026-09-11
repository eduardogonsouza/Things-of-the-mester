import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfAuthenticated, RequireAuth } from "@/components/SessionGuard";
import { LoadingState } from "@/components/PageShell";
import { AppShell } from "@/components/AppShell";
import { LoginPage } from "@/pages/login";

function lazyPage<Key extends string>(
  load: () => Promise<Record<Key, React.ComponentType>>,
  name: Key,
) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const CharactersPage = lazyPage(
  () => import("@/pages/characters"),
  "CharactersPage",
);
const CharacterWizardPage = lazyPage(
  () => import("@/pages/character-wizard"),
  "CharacterWizardPage",
);
const CharacterPage = lazyPage(
  () => import("@/pages/character"),
  "CharacterPage",
);
const CampaignsPage = lazyPage(
  () => import("@/pages/campaigns"),
  "CampaignsPage",
);
const CampaignPage = lazyPage(
  () => import("@/pages/campaign"),
  "CampaignPage",
);
const CampaignCharactersPage = lazyPage(
  () => import("@/pages/campaign-characters"),
  "CampaignCharactersPage",
);
const CampaignPlayersPage = lazyPage(
  () => import("@/pages/campaign-players"),
  "CampaignPlayersPage",
);
const LibraryPage = lazyPage(() => import("@/pages/library"), "LibraryPage");
const LibraryItemPage = lazyPage(
  () => import("@/pages/library-item"),
  "LibraryItemPage",
);
const EmailSignupPage = lazyPage(
  () => import("@/pages/email-signup"),
  "EmailSignupPage",
);
const AuthCallbackPage = lazyPage(
  () => import("@/pages/auth-callback"),
  "AuthCallbackPage",
);
const PasswordResetPage = lazyPage(
  () => import("@/pages/password-reset"),
  "PasswordResetPage",
);
const PasswordUpdatePage = lazyPage(
  () => import("@/pages/password-update"),
  "PasswordUpdatePage",
);
const CreaturePage = lazyPage(
  () => import("@/pages/creature"),
  "CreaturePage",
);
const TrashPage = lazyPage(() => import("@/pages/trash"), "TrashPage");
const SettingsPage = lazyPage(
  () => import("@/pages/settings"),
  "SettingsPage",
);
const InvitePage = lazyPage(() => import("@/pages/invite"), "InvitePage");
const NotFoundPage = lazyPage(() => import("@/pages/not-found"), "NotFoundPage");

const GuestTabletopPage = lazy(() =>
  import("@/pages/tabletop").then((module) => ({
    default: module.GuestTabletopPage,
  })),
);
const RemoteTabletopPage = lazy(() =>
  import("@/pages/tabletop").then((module) => ({
    default: module.RemoteTabletopPage,
  })),
);

function LazyTabletop({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState />}>
      {children}
    </Suspense>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState />}>
    <Routes>
      <Route
        path="/"
        element={
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route
        path="/auth/cadastro"
        element={
          <RedirectIfAuthenticated>
            <EmailSignupPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/auth/recover-password"
        element={
          <RedirectIfAuthenticated>
            <PasswordResetPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route path="/auth/update-password" element={<PasswordUpdatePage />} />

      <Route
        path="/guest"
        element={
          <LazyTabletop>
            <GuestTabletopPage />
          </LazyTabletop>
        }
      />
      <Route
        path="/guest/players"
        element={
          <LazyTabletop>
            <GuestTabletopPage playerView />
          </LazyTabletop>
        }
      />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/fichas" element={<CharactersPage />} />
        <Route path="/fichas/nova" element={<CharacterWizardPage />} />
        <Route path="/fichas/:id" element={<CharacterPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/campaigns/:id" element={<CampaignPage />} />
        <Route path="/campaigns/:id/fichas" element={<CampaignCharactersPage />} />
        <Route path="/campaigns/:id/jogadores" element={<CampaignPlayersPage />} />
        <Route
          path="/bestiario"
          element={<Navigate to="/library/tokens" replace />}
        />
        <Route path="/bestiario/:id" element={<CreaturePage />} />
        <Route path="/lixeira" element={<TrashPage />} />
        <Route path="/library" element={<Navigate to="/library/tokens" replace />} />
        <Route path="/library/:kind" element={<LibraryPage />} />
        <Route path="/library/:kind/:id" element={<LibraryItemPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/dashboard" element={<Navigate to="/fichas" replace />} />
        <Route path="/profile" element={<Navigate to="/settings" replace />} />
      </Route>
      <Route
        path="/tabletop/:id"
        element={
          <RequireAuth>
            <LazyTabletop>
              <RemoteTabletopPage />
            </LazyTabletop>
          </RequireAuth>
        }
      />
      <Route
        path="/tabletop/:id/players"
        element={
          <RequireAuth>
            <LazyTabletop>
              <RemoteTabletopPage playerView />
            </LazyTabletop>
          </RequireAuth>
        }
      />

      <Route path="/convite/:token" element={<InvitePage />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
