/**
 * Authenticated app shell wrapping all /app/* routes.
 * Shows a loading spinner while session bootstraps, redirects to /login if not authenticated.
 */
import { Navigate, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { authApi } from "@/features/auth/api/auth.api";
import { useSession } from "@/providers/SessionProvider";
import { RoleSwitcher } from "./RoleSwitcher";
import { Sidebar } from "./Sidebar";

function TopBar() {
  const { user, clearSession } = useSession();
  const { t } = useTranslation();

  const handleLogout = async () => {
    await authApi.logout();
    clearSession();
  };

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 shrink-0">
      <span className="text-base font-bold tracking-tight text-zinc-900">KaufBau</span>
      <RoleSwitcher />
      <div className="flex items-center gap-3">
        <span className="hidden sm:block text-sm text-zinc-500">{user?.email}</span>
        <button
          onClick={() => void handleLogout()}
          className="text-sm text-zinc-500 hover:text-zinc-900 underline"
        >
          {t("shell.logout")}
        </button>
      </div>
    </header>
  );
}

export function AppShell() {
  const { isLoading, isAuthenticated } = useSession();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="text-zinc-400 text-sm animate-pulse">Laden…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex flex-col h-screen">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-zinc-50 p-6 pb-20 md:pb-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
