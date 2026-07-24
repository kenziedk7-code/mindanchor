import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
});

const PRO_CHECKOUT_URL =
  "https://buy.stripe.com/00w5kF9cs1KyeGx7OHe7m03";
const PREMIUM_CHECKOUT_URL =
  "https://buy.stripe.com/9B6bJ3bkA0Gucyp6KDe7m04";

const FREE_FEATURES = [
  "Up to 15 tasks",
  "3 rooms with location reminders",
  "3 timer presets",
  "Visual timer with progress ring",
];

const PRO_FEATURES = [
  "Unlimited tasks",
  "Unlimited rooms",
  "Unlimited timer presets",
  "Location reminders",
  "Visual timer with progress ring",
];

const PREMIUM_FEATURES = [
  "Everything in Pro",
  "Priority support",
  "Early access to new features",
];

function PricingPage() {
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "true") {
      setShowSuccess(true);
      // Clean the URL without reload
      const url = new URL(window.location.href);
      url.searchParams.delete("success");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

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

        {/* Success banner */}
        {showSuccess && (
          <div className="mx-auto mb-8 max-w-lg rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-center">
            <p className="text-sm font-medium text-emerald-700">
              🎉 Payment successful! Your account will be upgraded shortly.
            </p>
            <p className="mt-1 text-xs text-emerald-600">
              If it doesn&apos;t update within a few minutes, please contact
              support.
            </p>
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

          {/* Pro */}
          <div className="rounded-2xl border-2 border-indigo-500 bg-white p-8 shadow-lg ring-1 ring-indigo-500">
            <div className="mb-2 inline-block rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
              Most popular
            </div>
            <h2 className="mb-1 text-xl font-bold text-gray-900">Pro</h2>
            <p className="mb-6 text-sm text-gray-500">
              Unlimited access, one-time payment
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900">
                $49
              </span>
              <span className="text-gray-500">/lifetime</span>
            </div>
            <a
              href={PRO_CHECKOUT_URL}
              className="block w-full rounded-xl bg-indigo-600 px-4 py-3 text-center text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
            >
              Buy Pro
            </a>
            <p className="mt-3 text-center text-xs text-gray-400">
              After payment, your account will be upgraded shortly
            </p>
          </div>

          {/* Premium */}
          <div className="rounded-2xl border border-gray-200 bg-white p-8">
            <div className="mb-2 inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-semibold text-emerald-700">
              Best value
            </div>
            <h2 className="mb-1 text-xl font-bold text-gray-900">Premium</h2>
            <p className="mb-6 text-sm text-gray-500">
              Everything plus priority support
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900">
                $79
              </span>
              <span className="text-gray-500">/lifetime</span>
            </div>
            <a
              href={PREMIUM_CHECKOUT_URL}
              className="block w-full rounded-xl bg-indigo-600 px-4 py-3 text-center text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
            >
              Buy Premium
            </a>
            <p className="mt-3 text-center text-xs text-gray-400">
              After payment, your account will be upgraded shortly
            </p>
          </div>
        </div>

        {/* Feature comparisons */}
        <div className="mt-16 rounded-2xl border border-gray-200 bg-white p-8">
          <h2 className="mb-6 text-xl font-bold text-gray-900">
            What's included
          </h2>
          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Free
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
                Pro
              </h3>
              <ul className="space-y-2">
                {PRO_FEATURES.map((f) => (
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
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-600">
                Premium
              </h3>
              <ul className="space-y-2">
                {PREMIUM_FEATURES.map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 text-sm text-gray-900"
                  >
                    <svg
                      className="h-4 w-4 shrink-0 text-emerald-500"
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

        {/* Help text */}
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
