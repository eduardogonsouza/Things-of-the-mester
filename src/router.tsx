import { Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfAuthenticated, RequireAuth } from "./auth/SessionGuard";
import { CampaignPage } from "./pages/CampaignPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LibraryPage } from "./pages/LibraryPage";
import { LoginPage } from "./pages/LoginPage";
import { RecoveryPage } from "./pages/RecoveryPage";
import { SettingsPage } from "./pages/SettingsPage";
import {
  GuestTabletopPage,
  RemoteTabletopPage,
} from "./pages/TabletopRoutes";
import { TotpChallengePage } from "./pages/TotpChallengePage";
import { TotpSetupPage } from "./pages/TotpSetupPage";

/**
 * Rotas do aplicativo.
 *
 * O modo convidado e uma mesa unica e local, sem campanha nem cadastro: quem
 * entra por `/guest` cai direto no editor. A rota nao passa por guarda alguma
 * e nao toca a rede, que e o que mantem o aplicativo utilizavel sem backend,
 * como sempre foi. O ramo autenticado exige uma sessao com o autenticador ja
 * verificado.
 */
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

      <Route path="/guest" element={<GuestTabletopPage />} />
      <Route path="/guest/players" element={<GuestTabletopPage playerView />} />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <DashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/campaigns/:id"
        element={
          <RequireAuth>
            <CampaignPage />
          </RequireAuth>
        }
      />
      <Route
        path="/library"
        element={
          <RequireAuth>
            <LibraryPage />
          </RequireAuth>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/tabletop/:id"
        element={
          <RequireAuth>
            <RemoteTabletopPage />
          </RequireAuth>
        }
      />
      <Route
        path="/tabletop/:id/players"
        element={
          <RequireAuth>
            <RemoteTabletopPage playerView />
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
