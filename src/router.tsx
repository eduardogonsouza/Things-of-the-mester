import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { RedirectIfAuthenticated, RequireAuth } from "./auth/SessionGuard";
import { CampaignPage } from "./pages/CampaignPage";
import { DashboardPage } from "./pages/DashboardPage";
import { AppShell, LoadingState } from "./pages/AppShell";
import { LibraryDetailPage } from "./pages/LibraryDetailPage";
import { LibraryPage } from "./pages/LibraryPage";
import { LoginPage } from "./pages/LoginPage";
import { RecoveryPage } from "./pages/RecoveryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TotpChallengePage } from "./pages/TotpChallengePage";
import { TotpSetupPage } from "./pages/TotpSetupPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProfilePage } from "./pages/ProfilePage";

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
    <Routes>
      <Route
        path="/"
        element={
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route path="/auth/totp-setup" element={<TotpSetupPage />} />
      <Route path="/auth/totp-challenge" element={<TotpChallengePage />} />
      <Route path="/auth/recovery" element={<RecoveryPage />} />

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
  );
}
