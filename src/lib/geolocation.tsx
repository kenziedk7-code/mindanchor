import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import type { Room, RoomReminder } from "~/lib/room-fns";
import { listRemindersFn, acknowledgeReminderFn } from "~/lib/room-fns";

// ---- Haversine distance ----

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ---- Token bucket: prevent re-triggering within 5 minutes ----

const TRIGGER_COOLDOWN_MS = 5 * 60 * 1000;
const triggeredReminders = new Map<string, number>();

function canTrigger(reminderId: string): boolean {
  const last = triggeredReminders.get(reminderId);
  if (!last) return true;
  return Date.now() - last > TRIGGER_COOLDOWN_MS;
}

function markTriggered(reminderId: string): void {
  triggeredReminders.set(reminderId, Date.now());
}

// ---- Types ----

export interface Toast {
  id: string;
  roomName: string;
  message: string;
  reminderId: string;
}

interface GeolocationContextValue {
  permissionState: PermissionState | "prompt" | null;
  requestPermission: () => void;
  setRooms: (rooms: Room[]) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  lastError: string | null;
}

const GeolocationContext = createContext<GeolocationContextValue>({
  permissionState: null,
  requestPermission: () => {},
  setRooms: () => {},
  toasts: [],
  dismissToast: () => {},
  lastError: null,
});

export function useGeolocation() {
  return useContext(GeolocationContext);
}

// ---- Provider ----

export function GeolocationProvider({ children }: { children: ReactNode }) {
  const [permissionState, setPermissionState] = useState<
    PermissionState | "prompt" | null
  >(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const roomsRef = useRef<Room[]>([]);
  const activeRemindersRef = useRef<Map<string, RoomReminder[]>>(new Map());
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch reminders for all rooms with geolocation data
  const refreshReminders = useCallback(async () => {
    const rooms = roomsRef.current.filter(
      (r) => r.latitude != null && r.longitude != null,
    );
    const newMap = new Map<string, RoomReminder[]>();

    for (const room of rooms) {
      try {
        const reminders = await listRemindersFn({ data: { roomId: room.id } });
        newMap.set(room.id, reminders);
      } catch {
        // silently fail
      }
    }
    activeRemindersRef.current = newMap;
  }, []);

  // Called by page components when rooms are loaded/updated
  const setRooms = useCallback(
    (rooms: Room[]) => {
      roomsRef.current = rooms;
      // Refresh reminders when rooms change
      refreshReminders();
    },
    [refreshReminders],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Check permission on mount
  useEffect(() => {
    if ("permissions" in navigator) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
          setPermissionState(status.state);
          status.addEventListener("change", () => {
            setPermissionState(status.state);
          });
        })
        .catch(() => {
          setPermissionState("prompt");
        });
    } else {
      setPermissionState("prompt");
    }
  }, []);

  const requestPermission = useCallback(() => {
    if (!navigator.geolocation) {
      setLastError("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => {
        setPermissionState("granted");
        setLastError(null);
        // Also refresh reminders now that we have permission
        refreshReminders();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionState("denied");
          setLastError(
            "Location permission denied. Enable it in your browser settings.",
          );
        } else {
          setLastError("Could not get location: " + err.message);
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, [refreshReminders]);

  // Start/stop watching based on permission and rooms
  useEffect(() => {
    if (permissionState !== "granted") {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    const roomsWithLocation = roomsRef.current.filter(
      (r) => r.latitude != null && r.longitude != null,
    );
    if (roomsWithLocation.length === 0) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    // Start watching position
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const currentRooms = roomsRef.current;

        for (const room of currentRooms) {
          if (room.latitude == null || room.longitude == null) continue;

          const dist = haversineDistanceMeters(
            latitude,
            longitude,
            room.latitude,
            room.longitude,
          );

          if (dist <= room.radius_meters) {
            const reminders = activeRemindersRef.current.get(room.id) ?? [];
            for (const reminder of reminders) {
              if (!reminder.enabled) continue;
              if (!canTrigger(reminder.id)) continue;

              markTriggered(reminder.id);

              const toastId = `reminder-${reminder.id}-${Date.now()}`;
              setToasts((prev) => [
                ...prev,
                {
                  id: toastId,
                  roomName: room.name,
                  message: reminder.message,
                  reminderId: reminder.id,
                },
              ]);

              acknowledgeReminderFn({ data: { id: reminder.id } }).catch(
                () => {},
              );

              setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== toastId));
              }, 8000);
            }
          }
        }
      },
      (err) => {
        setLastError("Location watch error: " + err.message);
      },
      {
        enableHighAccuracy: false,
        timeout: 30000,
        maximumAge: 10000,
      },
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [permissionState]);

  // Poll reminders every 30s
  useEffect(() => {
    if (permissionState !== "granted") return;

    pollingRef.current = setInterval(refreshReminders, 30000);

    return () => {
      if (pollingRef.current !== null) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [permissionState, refreshReminders]);

  return (
    <GeolocationContext.Provider
      value={{
        permissionState,
        requestPermission,
        setRooms,
        toasts,
        dismissToast,
        lastError,
      }}
    >
      {children}
      {/* Toast container */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex animate-[slideUp_0.3s_ease-out] items-start gap-3 rounded-2xl border border-indigo-200 bg-white px-5 py-4 shadow-lg"
              style={{
                animation: "slideUp 0.3s ease-out",
              }}
            >
              <span className="mt-0.5 text-xl" aria-hidden>
                📍
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-indigo-700">
                  {toast.roomName}
                </div>
                <div className="text-sm text-gray-700">{toast.message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 rounded-lg p-1 text-gray-300 transition hover:bg-gray-100 hover:text-gray-500"
                aria-label="Dismiss"
              >
                <svg
                  className="h-4 w-4"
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
          ))}
        </div>
      )}

      {/* iOS foreground-only note */}
      {permissionState === "granted" &&
        /iPhone|iPad|iPod/.test(navigator.userAgent) && (
          <div className="pointer-events-none fixed bottom-4 right-4 z-40 max-w-xs rounded-xl bg-gray-900/90 px-4 py-2 text-xs text-gray-300 shadow-lg">
            Room reminders work in the foreground only on iOS. Keep the app open
            to get location-triggered reminders.
          </div>
        )}

      {/* CSS keyframes for toast animation */}
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </GeolocationContext.Provider>
  );
}
