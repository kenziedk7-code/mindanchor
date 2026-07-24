import { useState, useEffect, useCallback } from "react";

const DISMISS_KEY = "mindanchor_install_dismissed";

function isSupported(): boolean {
  // Only show on Chromium Android or iOS Safari
  const ua = navigator.userAgent;
  const isAndroidChrome = /Android/.test(ua) && /Chrome/.test(ua) && !/Edge/.test(ua);
  const isIOS = /iPhone|iPad|iPod/.test(ua);
  return isAndroidChrome || isIOS;
}

function wasDismissed(): boolean {
  try {
    const val = localStorage.getItem(DISMISS_KEY);
    if (!val) return false;
    const ts = parseInt(val, 10);
    return Date.now() - ts < 7 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function setDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if already installed
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    if (standalone || !isSupported() || wasDismissed()) return;

    // Listen for beforeinstallprompt (Chromium)
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    // For iOS Safari (no beforeinstallprompt), show after a short delay
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    let iosTimer: ReturnType<typeof setTimeout> | undefined;
    if (isIOS && !standalone && !wasDismissed()) {
      iosTimer = setTimeout(() => setVisible(true), 3000);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const handleInstall = useCallback(async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === "accepted") {
        setVisible(false);
        return;
      }
    }
    // iOS Safari: they need to use the share sheet
    // Give them a hint if on iOS
    setDismissed();
    setVisible(false);
  }, [deferredPrompt]);

  const handleDismiss = useCallback(() => {
    setDismissed();
    setVisible(false);
  }, []);

  if (!visible || isStandalone) return null;

  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 banner-enter pb-safe">
      <div className="mx-auto max-w-4xl px-4 pb-4">
        <div className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-white px-5 py-4 shadow-xl">
          <span className="text-2xl" aria-hidden>
            ⚓
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">
              Add MindAnchor to your home screen
            </p>
            <p className="text-xs text-gray-500">
              {isIOS
                ? "Tap the share button and select 'Add to Home Screen' for quick access."
                : "Quick access to your timers, tasks, and reminders."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isIOS && (
              <button
                type="button"
                onClick={handleInstall}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition active:scale-95 hover:bg-indigo-700"
              >
                Install
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-xl p-2 text-gray-300 transition hover:bg-gray-100 hover:text-gray-500"
              aria-label="Dismiss"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
