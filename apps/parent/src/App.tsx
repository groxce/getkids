import { useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useStore } from "./store";
import { connectParentSocket, disconnectParentSocket } from "./socket";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ChildPage } from "./pages/ChildPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AuditPage } from "./pages/AuditPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import {
  PasswordResetConfirmPage,
  PasswordResetRequestPage,
} from "./pages/PasswordResetPage";
import { Header } from "./components/Header";

export function App() {
  const accessToken = useStore((s) => s.accessToken);

  useEffect(() => {
    if (accessToken) {
      connectParentSocket(accessToken);
      return () => disconnectParentSocket();
    }
  }, [accessToken]);

  return (
    <div className="min-h-full flex flex-col">
      <Header />
      <main className="flex-1">
        <Routes>
          <Route
            path="/"
            element={accessToken ? <DashboardPage /> : <Navigate to="/login" replace />}
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/children/:childId"
            element={accessToken ? <ChildPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/children/:childId/reports"
            element={accessToken ? <ReportsPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/settings/notifications"
            element={accessToken ? <SettingsPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/audit"
            element={accessToken ? <AuditPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/privacy"
            element={accessToken ? <PrivacyPage /> : <Navigate to="/login" replace />}
          />
          <Route path="/password-reset" element={<PasswordResetRequestPage />} />
          <Route path="/password-reset/confirm" element={<PasswordResetConfirmPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}

function NotFound() {
  const nav = useNavigate();
  return (
    <div className="p-12 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <button
        className="mt-4 px-3 py-2 rounded bg-slate-800 text-white"
        onClick={() => nav("/")}
      >
        Back to dashboard
      </button>
    </div>
  );
}
