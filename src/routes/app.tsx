import { createFileRoute, Outlet, redirect, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { getMe, logoutFn } from "~/lib/auth-fns";
import { getSubscriptionInfoFn } from "~/lib/stripe-fns";
import { GeolocationProvider } from "~/lib/geolocation";
import { InstallPrompt } from "~/components/InstallPrompt";
import { OfflineBanner } from "~/components/OfflineBanner";
import { NotificationPrompt } from "~/components/NotificationPrompt";
import { ToastProvider } from "~/components/ToastContainer";

export const Route = createFileRoute("/app")({
  beforeLoad: async ({ location }) => {
    try {
      const user = await getMe();
      if (!user) {
        throw redirect({ to: "/login", search: { redirect: location.href } });
      }
      return { user };
    } catch (err) {
      if (err instanceof Error && err.message.includes("redirect")) throw err;
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const [tier, setTier] = useState<string>("free");

  useEffect(() => {
    getSubscriptionInfoFn()
      .then((info) => setTier(info.tier))
      .catch(() => {});
  }, []);

  async function handleLogout(e: React.FormEvent) {
    e.preventDefault();
    await logoutFn();
    window.location.href = "/";
  }

  const isPaid = tier !== "free";

  return (
    <GeolocationProvider>
      <ToastProvider>
        <div className="flex min-h-dvh flex-col">
          <OfflineBanner />
          <header className="border-b border-gray-200 bg-white">
            <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
              <Link to="/app" className="text-lg font-bold text-indigo-600">
                MindAnchor
              </Link>
              <nav className="flex items-center gap-4">
                <Link
                  to="/app/tasks"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Tasks
                </Link>
                <Link
                  to="/app/timers"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Timers
                </Link>
                <Link
                  to="/app/rooms"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Rooms
                </Link>
                {!isPaid && (
                  <Link
                    to="/pricing"
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Upgrade
                  </Link>
                )}
                <Link
                  to="/app/settings"
                  className="text-sm font-medium text-gray-500 hover:text-gray-700"
                >
                  Settings
                </Link>
                <form onSubmit={handleLogout}>
                  <button
                    type="submit"
                    className="text-sm font-medium text-gray-400 hover:text-gray-600"
                  >
                    Log out
                  </button>
                </form>
              </nav>
            </div>
          </header>
          <main className="flex-1">
            <Outlet />
          </main>
          <InstallPrompt />
          <NotificationPrompt />
        </div>
      </ToastProvider>
    </GeolocationProvider>
  );
}
