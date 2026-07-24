import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import {
  listPresets,
  createPreset,
  deletePreset,
  getPresetCount,
  type TimerPreset,
} from "~/lib/timer-fns";
import { TimerListSkeleton } from "~/components/Skeleton";
import { useToast } from "~/components/ToastContainer";

export const Route = createFileRoute("/app/timers/")({
  component: TimersPage,
});

const QUICK_START = [
  { label: "5 min", secs: 5 * 60 },
  { label: "15 min", secs: 15 * 60 },
  { label: "25 min", secs: 25 * 60 },
];

const COLORS = [
  { value: "indigo", bg: "bg-indigo-500", ring: "#6366f1" },
  { value: "emerald", bg: "bg-emerald-500", ring: "#10b981" },
  { value: "amber", bg: "bg-amber-500", ring: "#f59e0b" },
  { value: "rose", bg: "bg-rose-500", ring: "#f43f5e" },
  { value: "violet", bg: "bg-violet-500", ring: "#8b5cf6" },
  { value: "sky", bg: "bg-sky-500", ring: "#0ea5e9" },
];

const FREE_PRESET_LIMIT = 3;

function TimersPage() {
  const navigate = useNavigate();
  const [presets, setPresets] = useState<TimerPreset[]>([]);
  const [presetCount, setPresetCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formLabel, setFormLabel] = useState("");
  const [formMins, setFormMins] = useState("25");
  const [formColor, setFormColor] = useState("indigo");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const loadPresets = useCallback(async () => {
    try {
      const [presetsData, count] = await Promise.all([
        listPresets(),
        getPresetCount(),
      ]);
      setPresets(presetsData);
      setPresetCount(count);
    } catch {
      addToast("Failed to load presets", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  function handleQuickStart(secs: number) {
    const id = crypto.randomUUID();
    navigate({
      to: "/app/timers/$timerId",
      params: { timerId: id },
      search: { duration: secs, color: "indigo", presetId: null },
    });
  }

  function handlePresetClick(preset: TimerPreset) {
    navigate({
      to: "/app/timers/$timerId",
      params: { timerId: preset.id },
      search: {
        duration: preset.duration_secs,
        color: preset.color,
        presetId: preset.id,
      },
    });
  }

  async function handleDelete(presetId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    await deletePreset({ id: presetId });
    await loadPresets();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const label = formLabel.trim();
    if (!label) {
      setFormError("Enter a name for this preset");
      return;
    }
    const mins = parseInt(formMins, 10);
    if (isNaN(mins) || mins < 1 || mins > 180) {
      setFormError("Enter 1–180 minutes");
      return;
    }

    setSaving(true);
    const result = await createPreset({
      label,
      durationSecs: mins * 60,
      color: formColor,
    });

    if ("error" in result && result.error) {
      setFormError(result.error);
      setSaving(false);
      return;
    }

    setFormLabel("");
    setFormMins("25");
    setFormColor("indigo");
    setShowForm(false);
    setSaving(false);
    await loadPresets();
  }

  const atLimit = presetCount >= FREE_PRESET_LIMIT;

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="skeleton-shimmer mb-8 h-8 w-24 rounded-lg" />
        <div className="mb-10">
          <div className="skeleton-shimmer mb-3 h-4 w-24 rounded" />
          <div className="flex gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-24 flex-1 rounded-2xl" />
            ))}
          </div>
        </div>
        <div>
          <div className="skeleton-shimmer mb-3 h-4 w-28 rounded" />
          <TimerListSkeleton count={2} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-8 text-2xl font-bold text-gray-900">Timers</h1>

      {/* Quick Start */}
      <section className="mb-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
          Quick Start
        </h2>
        <div className="flex gap-3">
          {QUICK_START.map((qs) => (
            <button
              key={qs.secs}
              type="button"
              onClick={() => handleQuickStart(qs.secs)}
              className="flex-1 rounded-2xl bg-indigo-50 px-4 py-6 text-center font-semibold text-indigo-700 transition active:scale-95 hover:bg-indigo-100"
            >
              <div className="text-2xl">{qs.label.split(" ")[0]}</div>
              <div className="text-xs text-indigo-400">minutes</div>
            </button>
          ))}
        </div>
      </section>

      {/* Presets */}
      <section className="mb-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            Your Presets
          </h2>
          {!atLimit && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              + New Preset
            </button>
          )}
        </div>

        {atLimit && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Free tier limit: 3 presets.{" "}
            <Link to="/pricing" className="font-semibold underline">
              Upgrade to add more
            </Link>
            .
          </div>
        )}

        {/* New Preset Form */}
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="mb-4 rounded-2xl border border-gray-200 bg-white p-5"
          >
            <div className="mb-4">
              <label htmlFor="preset-label" className="mb-1 block text-sm font-medium text-gray-700">
                Name
              </label>
              <input
                id="preset-label"
                type="text"
                value={formLabel}
                onChange={(e) => setFormLabel(e.target.value)}
                placeholder="Deep work, Quick break..."
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                autoFocus
              />
            </div>

            <div className="mb-4">
              <label htmlFor="preset-mins" className="mb-1 block text-sm font-medium text-gray-700">
                Duration (minutes)
              </label>
              <input
                id="preset-mins"
                type="number"
                min={1}
                max={180}
                value={formMins}
                onChange={(e) => setFormMins(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div className="mb-5">
              <span className="mb-2 block text-sm font-medium text-gray-700">Color</span>
              <div className="flex gap-3">
                {COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setFormColor(c.value)}
                    className={`h-10 w-10 rounded-full ${c.bg} transition ${
                      formColor === c.value
                        ? "ring-2 ring-offset-2 ring-gray-900"
                        : "opacity-60 hover:opacity-100"
                    }`}
                    aria-label={c.value}
                  />
                ))}
              </div>
            </div>

            {formError && <p className="mb-3 text-sm text-red-600">{formError}</p>}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Preset"}
              </button>
              <button
                type="button"
                onClick={() => { setShowForm(false); setFormError(""); }}
                className="rounded-xl bg-gray-100 px-6 py-3 text-base font-medium text-gray-700 transition hover:bg-gray-200"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Preset Cards */}
        {presets.length === 0 && !showForm && (
          <div className="rounded-xl py-16 text-center">
            <div className="mb-4 text-5xl" aria-hidden>
              ⏱️
            </div>
            <p className="text-lg font-medium text-gray-500">
              No saved timers
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Create a preset or use Quick Start.
            </p>
          </div>
        )}

        <div className="space-y-2">
          {presets.map((preset) => {
            const mins = Math.floor(preset.duration_secs / 60);
            const secsRem = preset.duration_secs % 60;
            const durationLabel =
              secsRem > 0 ? `${mins}m ${secsRem}s` : `${mins} min`;
            const colorObj = COLORS.find((c) => c.value === preset.color) || COLORS[0];

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className="flex w-full items-center gap-4 rounded-2xl border border-gray-200 bg-white px-5 py-4 text-left transition active:scale-[0.98] hover:border-gray-300 hover:shadow-sm"
              >
                <div className={`h-10 w-10 flex-shrink-0 rounded-full ${colorObj.bg}`} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-gray-900">{preset.label}</div>
                  <div className="text-sm text-gray-500">{durationLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDelete(preset.id, e)}
                  className="rounded-lg p-2 text-gray-300 transition hover:bg-red-50 hover:text-red-500"
                  aria-label={`Delete ${preset.label}`}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
