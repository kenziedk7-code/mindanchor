import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-4 py-1.5 text-sm font-medium text-indigo-700">
          <span className="inline-block h-2 w-2 rounded-full bg-indigo-500" />
          Built for the ADHD brain
        </span>
        <h1 className="max-w-2xl text-5xl font-extrabold tracking-tight sm:text-7xl">
          MindAnchor
        </h1>
        <p className="max-w-lg text-xl text-gray-500">
          Productivity tools designed{" "}
          <em className="font-medium text-gray-700">for</em> how your brain works
          &mdash; not against it.
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          to="/signup"
          className="rounded-xl bg-indigo-600 px-8 py-3.5 text-lg font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          Get Started &mdash; Free
        </Link>
        <Link
          to="/login"
          className="rounded-xl border border-gray-300 px-8 py-3.5 text-lg font-semibold text-gray-700 hover:bg-gray-50"
        >
          Log in
        </Link>
      </div>

      <div className="mt-12 grid max-w-3xl gap-8 sm:grid-cols-3">
        <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-100 p-6">
          <span className="text-3xl">⏱️</span>
          <h3 className="font-semibold">Visual Timers</h3>
          <p className="text-sm text-gray-500">
            See time passing — no numbers, just a ring that drains.
          </p>
        </div>
        <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-100 p-6">
          <span className="text-3xl">📍</span>
          <h3 className="font-semibold">Room Reminders</h3>
          <p className="text-sm text-gray-500">
            Walk into a room and remember why you&apos;re there.
          </p>
        </div>
        <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-100 p-6">
          <span className="text-3xl">📋</span>
          <h3 className="font-semibold">Smart Lists</h3>
          <p className="text-sm text-gray-500">
            One flat list. Type and go. No folders, no friction.
          </p>
        </div>
      </div>

      <footer className="mt-16 text-sm text-gray-400">
        &copy; {new Date().getFullYear()} MindAnchor
      </footer>
    </main>
  );
}
