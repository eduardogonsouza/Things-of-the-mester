import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfAuthenticated, RequireAuth } from "./auth/SessionGuard";
import { LoadingState } from "./pages/AppShell";
import { AppShell } from "./features/shell/AppShell";
import { LoginPage } from "./pages/LoginPage";

function lazyPage<Key extends string>(
  load: () => Promise<Record<Key, React.ComponentType>>,
  name: Key,
) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const CampaignsPage = lazyPage(
  () => import("./features/campaigns/CampaignsPage"),
  "CampaignsPage",
);
const CampaignPage = lazyPage(
  () => import("./features/campaigns/CampaignPage"),
  "CampaignPage",
);
const LibraryPage = lazyPage(() => import("./features/library/LibraryPage"), "LibraryPage");
const LibraryItemPage = lazyPage(
  () => import("./features/library/LibraryItemPage"),
  "LibraryItemPage",
);
const EmailSignupPage = lazyPage(
  () => import("./pages/EmailSignupPage"),
  "EmailSignupPage",
);
const AuthCallbackPage = lazyPage(
  () => import("./pages/AuthCallbackPage"),
  "AuthCallbackPage",
);
const PasswordResetPage = lazyPage(
  () => import("./pages/PasswordResetPage"),
  "PasswordResetPage",
);
const PasswordUpdatePage = lazyPage(
  () => import("./pages/PasswordUpdatePage"),
  "PasswordUpdatePage",
);
const CreaturePage = lazyPage(
  () => import("./features/bestiary/CreaturePage"),
  "CreaturePage",
);
const TrashPage = lazyPage(() => import("./features/campaigns/TrashPage"), "TrashPage");
const PrepPage = lazyPage(() => import("./features/tabletops/PrepPage"), "PrepPage");
const SettingsPage = lazyPage(
  () => import("./features/account/SettingsPage"),
  "SettingsPage",
);
const NotFoundPage = lazyPage(() => import("./pages/NotFoundPage"), "NotFoundPage");

const GuestTabletopPage = lazy(() =>
  import("./pages/TabletopRoutes").then((module) => ({
    default: module.GuestTabletopPage,
  })),
);
const RemoteTabletopPage = lazy(() =>
  import("./pages/TabletopRoutes").then((module) => ({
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
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/campaigns/:id" element={<CampaignPage />} />
        <Route
          path="/bestiario"
          element={<Navigate to="/library/tokens" replace />}
        />
        <Route path="/bestiario/:id" element={<CreaturePage />} />
        <Route path="/lixeira" element={<TrashPage />} />
        <Route path="/mesa/:id/preparo" element={<PrepPage />} />
        <Route path="/library" element={<Navigate to="/library/tokens" replace />} />
        <Route path="/library/:kind" element={<LibraryPage />} />
        <Route path="/library/:kind/:id" element={<LibraryItemPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/dashboard" element={<Navigate to="/campaigns" replace />} />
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

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
