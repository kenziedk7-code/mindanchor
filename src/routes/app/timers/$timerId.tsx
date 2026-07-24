import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { onTimerComplete } from "~/components/NotificationPrompt";
import {
  getActiveSession,
  startSession,
  completeSession,
} from "~/lib/timer-fns";

interface TimerSearch {
  duration?: number;
  color?: string;
  presetId?: string | null;
}

export const Route = createFileRoute("/app/timers/$timerId")({
  validateSearch: (search: Record<string, unknown>): TimerSearch => ({
    duration: typeof search.duration === "number" ? search.duration : undefined,
    color: typeof search.color === "string" ? search.color : "indigo",
    presetId:
      search.presetId === null
        ? null
        : typeof search.presetId === "string"
          ? search.presetId
          : null,
  }),
  component: TimerPage,
});

const COLOR_MAP: Record<string, string> = {
  indigo: "#6366f1",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  violet: "#8b5cf6",
  sky: "#0ea5e9",
};

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function TimerPage() {
  const search = Route.useSearch();
  const params = Route.useParams();

  const durationSecs = search.duration ?? 25 * 60;
  const ringColor = COLOR_MAP[search.color ?? "indigo"] ?? COLOR_MAP.indigo;
  const presetId = search.presetId ?? null;

  const [totalSecs, setTotalSecs] = useState(durationSecs);
  const [remaining, setRemaining] = useState(durationSecs);
  const [running, setRunning] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [flash, setFlash] = useState(false);
  const [resumed, setResumed] = useState(false);

  const startTimeRef = useRef<number | null>(null);
  const elapsedBeforeRef = useRef(0);
  const rafRef = useRef<number>(0);
  const runningRef = useRef(false);
  const remainingRef = useRef(durationSecs);
  const totalRef = useRef(durationSecs);

  useEffect(() => { remainingRef.current = remaining; }, [remaining]);
  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { totalRef.current = totalSecs; }, [totalSecs]);

  // Resume active session on mount
  useEffect(() => {
    let cancelled = false;

    async function resume() {
      const session = await getActiveSession();
      if (cancelled || !session) return;

      const elapsed = Math.floor(
        (Date.now() - new Date(session.started_at).getTime()) / 1000,
      );
      const left = Math.max(0, session.duration_secs - elapsed);

      if (left <= 0) {
        setRemaining(0);
        setCompleted(true);
        setSessionId(session.id);
        await completeSession({ id: session.id, actualSecs: session.duration_secs });
        return;
      }

      setTotalSecs(session.duration_secs);
      setRemaining(left);
      setSessionId(session.id);
      elapsedBeforeRef.current = elapsed;
      setResumed(true);
      // Auto-start the resumed timer
      setRunning(true);
    }

    resume();
    return () => { cancelled = true; };
  }, []);

  const tick = useCallback(() => {
    if (!runningRef.current) return;

    const now = performance.now();
    if (startTimeRef.current === null) {
      startTimeRef.current = now;
    }

    const elapsedMs = now - startTimeRef.current;
    const totalElapsedSecs = elapsedBeforeRef.current + Math.floor(elapsedMs / 1000);
    const left = Math.max(0, totalRef.current - totalElapsedSecs);

    setRemaining(left);

    if (left <= 0) {
      setRunning(false);
      runningRef.current = false;
      setCompleted(true);
      setFlash(true);

      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }

      onTimerComplete();

      setTimeout(() => setFlash(false), 1200);

      if (sessionId) {
        completeSession({ id: sessionId, actualSecs: totalRef.current });
      }
      return;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [sessionId]);

  useEffect(() => {
    if (running) {
      startTimeRef.current = null;
      rafRef.current = requestAnimationFrame(tick);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [running, tick]);

  async function handleStart() {
    if (completed) return;

    if (!sessionId) {
      const result = await startSession({ presetId, durationSecs: totalSecs });
      if (result.session) {
        setSessionId(result.session.id);
      }
    }

    setRunning(true);
  }

  function handlePause() {
    setRunning(false);
    runningRef.current = false;
    const now = performance.now();
    if (startTimeRef.current !== null) {
      elapsedBeforeRef.current += Math.floor((now - startTimeRef.current) / 1000);
      startTimeRef.current = null;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }

  function handleReset() {
    setRunning(false);
    runningRef.current = false;
    startTimeRef.current = null;
    elapsedBeforeRef.current = 0;
    setRemaining(totalSecs);
    setCompleted(false);
    setFlash(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }

  const size = 280;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSecs > 0 ? remaining / totalSecs : 0;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="flex min-h-[calc(100dvh-57px)] flex-col items-center justify-center px-4 py-8">
      <Link
        to="/app/timers"
        className="mb-8 flex items-center gap-1 text-sm font-medium text-gray-400 hover:text-gray-600"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to timers
      </Link>

      <div className="relative mb-10 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          className={`-rotate-90 ${flash ? "drop-shadow-[0_0_24px_rgba(99,102,241,0.6)]" : ""}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`text-6xl font-bold tabular-nums tracking-tight ${
              completed
                ? "text-emerald-500"
                : remaining < 60
                  ? "text-rose-500"
                  : "text-gray-900"
            }`}
          >
            {formatTime(remaining)}
          </span>
          <span className="mt-1 text-sm text-gray-400">
            {completed ? "Done!" : running ? "Running" : "Paused"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {!running && !completed && (
          <button
            type="button"
            onClick={handleStart}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition active:scale-95 hover:bg-indigo-700"
            aria-label="Start timer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-8 w-8"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        )}

        {running && (
          <button
            type="button"
            onClick={handlePause}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-white shadow-lg transition active:scale-95 hover:bg-amber-600"
            aria-label="Pause timer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-7 w-7"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          </button>
        )}

        {completed && (
          <button
            type="button"
            onClick={handleReset}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition active:scale-95 hover:bg-emerald-600"
            aria-label="Reset timer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-7 w-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        )}

        {!running && !completed && (
          <button
            type="button"
            onClick={handleReset}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition active:scale-95 hover:bg-gray-200"
            aria-label="Reset timer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
