import { useState, useEffect } from "react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Reset dismissed state when going back online
  useEffect(() => {
    if (!offline) setDismissed(false);
  }, [offline]);

  if (!offline || dismissed) return null;

  return (
    <div className="sticky top-0 z-40 bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-white">
      <span>⚠️ You&apos;re offline — changes will sync when you reconnect</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="ml-3 inline-flex items-center rounded-lg px-2 py-0.5 text-xs text-amber-100 transition hover:bg-amber-600 hover:text-white"
        aria-label="Dismiss offline notice"
      >
        Dismiss
      </button>
    </div>
  );
}
