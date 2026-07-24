import { useState, useEffect, useCallback } from "react";

const PROMPT_KEY = "mindanchor_notification_prompted";
const COMPLETION_COUNT_KEY = "mindanchor_timer_completions";

function notificationSupported(): boolean {
  return "Notification" in window && "serviceWorker" in navigator;
}

function wasPrompted(): boolean {
  try {
    return localStorage.getItem(PROMPT_KEY) === "true";
  } catch {
    return false;
  }
}

function setPrompted(): void {
  try {
    localStorage.setItem(PROMPT_KEY, "true");
  } catch {
    // ignore
  }
}

/**
 * Call this from the timer page when a timer completes.
 * Returns true if the prompt was shown.
 */
let globalOnTimerComplete: (() => void) | null = null;

export function onTimerComplete(): boolean {
  if (globalOnTimerComplete) {
    globalOnTimerComplete();
    return true;
  }
  // increment completion count even if component not mounted yet
  if (!notificationSupported() || wasPrompted()) return false;
  const current = getCompletionCount();
  try {
    localStorage.setItem(COMPLETION_COUNT_KEY, String(current + 1));
  } catch {
    // ignore
  }
  return false;
}

function getCompletionCount(): number {
  try {
    return parseInt(localStorage.getItem(COMPLETION_COUNT_KEY) ?? "0", 10);
  } catch {
    return 0;
  }
}

interface NotificationPromptProps {
  /** Called when user accepts */
  onAccepted?: () => void;
}

export function NotificationPrompt({ onAccepted }: NotificationPromptProps) {
  const [visible, setVisible] = useState(false);
  const [showEnableBtn, setShowEnableBtn] = useState(true);

  // Check on mount
  useEffect(() => {
    if (!notificationSupported() || wasPrompted()) return;
    if (Notification.permission === "granted") return;

    // Show after 2nd timer completion
    const count = getCompletionCount();
    if (count >= 2) {
      setVisible(true);
    }
  }, []);

  // Register the global callback
  useEffect(() => {
    globalOnTimerComplete = () => {
      if (!notificationSupported()) return;
      if (Notification.permission === "granted" || wasPrompted()) return;

      const count = getCompletionCount();
      if (count >= 1) {
        setVisible(true);
      }
    };

    return () => {
      globalOnTimerComplete = null;
    };
  }, []);

  const handleEnable = useCallback(async () => {
    setShowEnableBtn(false);
    try {
      const result = await Notification.requestPermission();
      setPrompted();
      if (result === "granted") {
        onAccepted?.();
        setVisible(false);
      } else {
        setVisible(false);
      }
    } catch {
      setPrompted();
      setVisible(false);
    }
  }, [onAccepted]);

  const handleDismiss = useCallback(() => {
    setPrompted();
    setVisible(false);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-20 z-50 banner-enter px-4">
      <div className="mx-auto max-w-md rounded-2xl border border-indigo-200 bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="text-2xl" aria-hidden>
            🔔
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">
              Enable notifications?
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Get alerted when your timer finishes, even if the app is in the
              background.
            </p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          {showEnableBtn && (
            <button
              type="button"
              onClick={handleEnable}
              className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition active:scale-95 hover:bg-indigo-700"
            >
              Enable
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="flex-1 rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-600 transition active:scale-95 hover:bg-gray-200"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
