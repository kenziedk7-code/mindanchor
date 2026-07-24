import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/app/")({
  component: Dashboard,
});

function Dashboard() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="mb-2 text-3xl font-bold">Welcome to MindAnchor</h1>
      <p className="mb-8 text-lg text-gray-500">
        Your ADHD-friendly productivity toolkit.
      </p>

      <div className="grid gap-6 sm:grid-cols-3">
        <Link
          to="/app/tasks"
          className="rounded-xl border border-gray-200 p-6 hover:border-indigo-300 hover:shadow-sm"
        >
          <div className="mb-2 text-2xl">📋</div>
          <h2 className="text-lg font-semibold">Tasks</h2>
          <p className="text-sm text-gray-500">
            Smart to-do list with drag-and-drop
          </p>
        </Link>

        <Link
          to="/app/timers"
          className="rounded-xl border border-gray-200 p-6 hover:border-indigo-300 hover:shadow-sm"
        >
          <div className="mb-2 text-2xl">⏱️</div>
          <h2 className="text-lg font-semibold">Timers</h2>
          <p className="text-sm text-gray-500">
            Visual countdown timers for focus
          </p>
        </Link>

        <Link
          to="/app/rooms"
          className="rounded-xl border border-gray-200 p-6 hover:border-indigo-300 hover:shadow-sm"
        >
          <div className="mb-2 text-2xl">📍</div>
          <h2 className="text-lg font-semibold">Rooms</h2>
          <p className="text-sm text-gray-500">
            Location-based reminders
          </p>
        </Link>
      </div>
    </div>
  );
}
