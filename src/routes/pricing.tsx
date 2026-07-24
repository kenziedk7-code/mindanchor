import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { createCheckoutFn, getStripeStatusFn, PRICE_MONTHLY, PRICE_ANNUAL } from "~/lib/stripe-fns";

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
});

const FREE_FEATURES = [
  "Up to 15 tasks",
  "3 rooms with location reminders",
  "3 timer presets",
  "Visual timer with progress ring",
];

const PAID_FEATURES = [
  "Unlimited tasks",
  "Unlimited rooms",
  "Unlimited timer presets",
  "Visual timer with progress ring",
  "Priority support",
];

function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stripeReady, setStripeReady] = useState<boolean | null>(null); // null = loading

  useEffect(() => {
    getStripeStatusFn().then((status) => setStripeReady(status.configured)).catch(() => setStripeReady(false));
  }, []);

  async function handleCheckout(priceId: string, tier: "monthly" | "annual") {
    setLoading(tier);
    setError(null);

    try {
      const result = await createCheckoutFn({ data: { priceId, tier } });
      if (result.error) {
        if (result.error.includes("not configured")) {
          setStripeReady(false);
        }
        setError(result.error);
      } else if (result.url) {
        window.location.href = result.url;
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <main className="min-h-dvh bg-gray-50">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold text-indigo-600">
            MindAnchor
          </Link>
          <Link
            to="/login"
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Log in
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-16">
        {/* Hero */}
        <div className="mb-12 text-center">
          <h1 className="mb-3 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            Simple, ADHD-friendly pricing
          </h1>
          <p className="text-lg text-gray-500">
            Start free. Upgrade when you need more.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-auto mb-8 max-w-lg rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-center text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Plan cards */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Free tier */}
          <div className="rounded-2xl border border-gray-200 bg-white p-8">
            <h2 className="mb-1 text-xl font-bold text-gray-900">Free</h2>
            <p className="mb-6 text-sm text-gray-500">
              Get started with the essentials
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900">$0</span>
              <span className="text-gray-500">/forever</span>
            </div>
            <Link
              to="/signup"
              className="block w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-center text-base font-semibold text-gray-700 transition hover:bg-gray-50 active:scale-95"
            >
              Get Started
            </Link>
          </div>

          {/* Monthly */}
          <div className="rounded-2xl border-2 border-indigo-500 bg-white p-8 shadow-lg ring-1 ring-indigo-500">
            <div className="mb-2 inline-block rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
              Most flexible
            </div>
            <h2 className="mb-1 text-xl font-bold text-gray-900">Monthly</h2>
            <p className="mb-6 text-sm text-gray-500">
              Unlimited access, cancel anytime
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900">
                $9.99
              </span>
              <span className="text-gray-500">/month</span>
            </div>
            {stripeReady === false ? (
              <span className="block w-full rounded-xl bg-gray-200 px-4 py-3 text-center text-base font-semibold text-gray-500">
                Coming Soon
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleCheckout(PRICE_MONTHLY, "monthly")}
                disabled={loading === "monthly" || stripeReady === null}
                className="block w-full rounded-xl bg-indigo-600 px-4 py-3 text-center text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
              >
                {stripeReady === null ? "Loading..." : loading === "monthly" ? "Redirecting..." : "Subscribe Monthly"}
              </button>
            )}
          </div>

          {/* Annual */}
          <div className="rounded-2xl border border-gray-200 bg-white p-8">
            <div className="mb-2 inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-semibold text-emerald-700">
              Best value — save 33%
            </div>
            <h2 className="mb-1 text-xl font-bold text-gray-900">Annual</h2>
            <p className="mb-6 text-sm text-gray-500">
              Unlimited access, best price
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900">
                $79.99
              </span>
              <span className="text-gray-500">/year</span>
              <div className="mt-1 text-sm text-emerald-600 font-medium">
                Just $6.67/month — save 33%
              </div>
            </div>
            {stripeReady === false ? (
              <span className="block w-full rounded-xl bg-gray-200 px-4 py-3 text-center text-base font-semibold text-gray-500">
                Coming Soon
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleCheckout(PRICE_ANNUAL, "annual")}
                disabled={loading === "annual" || stripeReady === null}
                className="block w-full rounded-xl bg-indigo-600 px-4 py-3 text-center text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
              >
                {stripeReady === null ? "Loading..." : loading === "annual" ? "Redirecting..." : "Subscribe Annually"}
              </button>
            )}
          </div>
        </div>

        {/* Feature comparisons */}
        <div className="mt-16 rounded-2xl border border-gray-200 bg-white p-8">
          <h2 className="mb-6 text-xl font-bold text-gray-900">
            What's included
          </h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Free Plan
              </h3>
              <ul className="space-y-2">
                {FREE_FEATURES.map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 text-sm text-gray-600"
                  >
                    <svg
                      className="h-4 w-4 shrink-0 text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-indigo-600">
                Paid Plans
              </h3>
              <ul className="space-y-2">
                {PAID_FEATURES.map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 text-sm text-gray-900"
                  >
                    <svg
                      className="h-4 w-4 shrink-0 text-indigo-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={3}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* FAQ bit */}
        <div className="mt-12 text-center text-sm text-gray-400">
          <p>
            Questions?{" "}
            <a
              href="mailto:support@mindanchor.app"
              className="underline hover:text-gray-600"
            >
              Contact support
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
