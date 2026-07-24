import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { getSubscriptionInfoFn } from "~/lib/user-fns";
import { logoutFn } from "~/lib/auth-fns";

export const Route = createFileRoute("/app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [tier, setTier] = useState<string>("free");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const info = await getSubscriptionInfoFn();
        setTier(info.tier);
      } catch {
        setError("Failed to load settings");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleLogout(e: React.FormEvent) {
    e.preventDefault();
    await logoutFn();
    window.location.href = "/";
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-gray-200" />
          <div className="h-24 rounded-xl bg-gray-100" />
        </div>
      </div>
    );
  }

  const isPaid = tier !== "free";
  const tierLabel =
    tier === "pro"
      ? "Pro"
      : tier === "premium"
        ? "Premium"
        : "Free";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-8 text-2xl font-bold text-gray-900">Settings</h1>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Subscription card */}
      <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Subscription
        </h2>

        <div className="mb-4 flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${
              isPaid
                ? "bg-indigo-100 text-indigo-700"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                isPaid ? "bg-indigo-500" : "bg-gray-400"
              }`}
            />
            {tierLabel} plan
          </span>
        </div>

        {isPaid ? (
          <p className="text-sm text-gray-600">
            You're on the {tierLabel} plan with unlimited access to all
            features. Thank you for supporting MindAnchor!
          </p>
        ) : (
          <div>
            <p className="mb-4 text-sm text-gray-600">
              You're on the Free plan with limited features. Upgrade to unlock
              unlimited tasks, rooms, and timer presets.
            </p>
            <Link
              to="/pricing"
              className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
            >
              Upgrade to Pro
            </Link>
          </div>
        )}
      </div>

      {/* Account section */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Account</h2>

        <form onSubmit={handleLogout}>
          <button
            type="submit"
            className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 active:scale-95"
          >
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
