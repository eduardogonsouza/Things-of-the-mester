import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { RedirectIfAuthenticated, RequireAuth } from "./auth/SessionGuard";
import { AppShell, LoadingState } from "./pages/AppShell";
import { LoginPage } from "./pages/LoginPage";

function lazyPage<Key extends string>(
  load: () => Promise<Record<Key, React.ComponentType>>,
  name: Key,
) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const CampaignPage = lazyPage(() => import("./pages/CampaignPage"), "CampaignPage");
const DashboardPage = lazyPage(() => import("./pages/DashboardPage"), "DashboardPage");
const LibraryDetailPage = lazyPage(
  () => import("./pages/LibraryDetailPage"),
  "LibraryDetailPage",
);
const LibraryPage = lazyPage(() => import("./pages/LibraryPage"), "LibraryPage");
const EmailSignupPage = lazyPage(
  () => import("./pages/EmailSignupPage"),
  "EmailSignupPage",
);
const AuthCallbackPage = lazyPage(
  () => import("./pages/AuthCallbackPage"),
  "AuthCallbackPage",
);
const MfaChallengePage = lazyPage(
  () => import("./pages/MfaChallengePage"),
  "MfaChallengePage",
);
const PasswordResetPage = lazyPage(
  () => import("./pages/PasswordResetPage"),
  "PasswordResetPage",
);
const PasswordUpdatePage = lazyPage(
  () => import("./pages/PasswordUpdatePage"),
  "PasswordUpdatePage",
);
const SettingsPage = lazyPage(() => import("./pages/SettingsPage"), "SettingsPage");
const NotFoundPage = lazyPage(() => import("./pages/NotFoundPage"), "NotFoundPage");
const ProfilePage = lazyPage(() => import("./pages/ProfilePage"), "ProfilePage");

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
      <Route path="/auth/mfa-challenge" element={<MfaChallengePage />} />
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
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/campaigns/:id" element={<CampaignPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/library/:type/:id" element={<LibraryDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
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
