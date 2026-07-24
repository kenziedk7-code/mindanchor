import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import {
  listRoomsFn,
  updateRoomFn,
  deleteRoomFn,
  listRemindersFn,
  createReminderFn,
  updateReminderFn,
  deleteReminderFn,
  type Room,
  type RoomReminder,
} from "~/lib/room-fns";

export const Route = createFileRoute("/app/rooms/$roomId")({
  component: RoomDetailPage,
});

function RoomDetailPage() {
  const navigate = useNavigate();
  const { roomId } = Route.useParams();

  const [room, setRoom] = useState<Room | null>(null);
  const [reminders, setReminders] = useState<RoomReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit room fields
  const [editName, setEditName] = useState("");
  const [editRadius, setEditRadius] = useState(15);
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomSaved, setRoomSaved] = useState(false);

  // Reminder input
  const [newReminderText, setNewReminderText] = useState("");
  const [addingReminder, setAddingReminder] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Load room and reminders
  const loadRoom = useCallback(async () => {
    try {
      const rooms = await listRoomsFn();
      const found = rooms.find((r) => r.id === roomId);
      if (!found) {
        setError("Room not found");
        setLoading(false);
        return;
      }
      setRoom(found);
      setEditName(found.name);
      setEditRadius(found.radius_meters);

      const rems = await listRemindersFn({ data: { roomId } });
      setReminders(rems);
    } catch {
      setError("Failed to load room");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Save room edits
  async function handleSaveRoom(e: React.FormEvent) {
    e.preventDefault();
    const name = editName.trim();
    if (!name) return;

    setSavingRoom(true);
    const result = await updateRoomFn({
      data: { id: roomId, name, radiusMeters: editRadius },
    });

    if ("error" in result && result.error) {
      setError(result.error);
    } else {
      setRoom(result.room ?? null);
      setRoomSaved(true);
      setTimeout(() => setRoomSaved(false), 2000);
    }
    setSavingRoom(false);
  }

  // Capture location
  async function handleCaptureLocation() {
    if (!navigator.geolocation) {
      showToast("Geolocation not supported by your browser");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        const result = await updateRoomFn({
          data: { id: roomId, latitude: lat, longitude: lng },
        });

        if ("error" in result && result.error) {
          showToast("Failed to save location: " + result.error);
        } else {
          setRoom(result.room ?? null);
          showToast(
            `📍 Location captured: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          );
        }
      },
      (err) => {
        showToast("Location error: " + err.message);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }

  // Delete room
  async function handleDeleteRoom() {
    if (!confirm("Delete this room and all its reminders?")) return;
    await deleteRoomFn({ data: { id: roomId } });
    navigate({ to: "/app/rooms" });
  }

  // Add reminder
  async function handleAddReminder(e: React.FormEvent) {
    e.preventDefault();
    const message = newReminderText.trim();
    if (!message) return;

    setAddingReminder(true);
    const result = await createReminderFn({
      data: { roomId, message },
    });

    if ("error" in result && result.error) {
      showToast(result.error);
    } else {
      setNewReminderText("");
      setReminders((prev) => [...prev, result.reminder!]);
    }
    setAddingReminder(false);
  }

  // Toggle reminder
  async function handleToggleReminder(reminder: RoomReminder) {
    const newEnabled = !reminder.enabled;

    // Optimistic
    setReminders((prev) =>
      prev.map((r) =>
        r.id === reminder.id ? { ...r, enabled: newEnabled ? 1 : 0 } : r,
      ),
    );

    try {
      await updateReminderFn({
        data: { id: reminder.id, enabled: newEnabled },
      });
    } catch {
      // Rollback
      setReminders((prev) =>
        prev.map((r) =>
          r.id === reminder.id ? { ...r, enabled: reminder.enabled } : r,
        ),
      );
      showToast("Failed to update reminder");
    }
  }

  // Delete reminder
  async function handleDeleteReminder(reminderId: string) {
    // Optimistic
    setReminders((prev) => prev.filter((r) => r.id !== reminderId));

    try {
      await deleteReminderFn({ data: { id: reminderId } });
    } catch {
      showToast("Failed to delete reminder");
      // Reload to reconcile
      const rems = await listRemindersFn({ data: { roomId } });
      setReminders(rems);
    }
  }

  // Dismiss errors
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 3000);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 rounded bg-gray-200" />
          <div className="h-8 w-64 rounded bg-gray-200" />
          <div className="h-24 rounded-xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link
          to="/app/rooms"
          className="mb-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to rooms
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!room) return null;

  const hasLocation = room.latitude != null && room.longitude != null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* Toast */}
      {toast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Back link */}
      <Link
        to="/app/rooms"
        className="mb-6 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700"
      >
        &larr; Back to rooms
      </Link>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Room header */}
      <div className="mb-8">
        <form onSubmit={handleSaveRoom} className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="min-w-[200px] flex-1 rounded-xl border border-gray-300 px-4 py-3 text-xl font-bold text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            aria-label="Room name"
          />
          <button
            type="submit"
            disabled={savingRoom || editName.trim() === room.name}
            className="rounded-xl bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
          >
            {savingRoom ? "Saving..." : roomSaved ? "✓ Saved" : "Save"}
          </button>
        </form>
      </div>

      {/* Location card */}
      <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">Location</h2>

        {hasLocation ? (
          <div className="mb-4 rounded-xl bg-green-50 px-4 py-3">
            <p className="text-sm text-green-800">
              📍 Captured at {room.latitude!.toFixed(5)},{" "}
              {room.longitude!.toFixed(5)}
            </p>
          </div>
        ) : (
          <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-800">
              ⚠️ Location not set — reminders won't trigger until you capture
              this room's location.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleCaptureLocation}
          className="rounded-xl bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
        >
          {hasLocation ? "Recapture Location" : "Capture Location"}
        </button>
      </div>

      {/* Radius */}
      <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Trigger Radius: {editRadius}m
        </h2>
        <input
          type="range"
          min={5}
          max={50}
          step={1}
          value={editRadius}
          onChange={(e) => {
            setEditRadius(parseInt(e.target.value, 10));
            setRoomSaved(false);
          }}
          className="w-full accent-indigo-600"
        />
        <div className="flex justify-between text-xs text-gray-400">
          <span>5m</span>
          <span>50m</span>
        </div>
        <p className="mt-2 text-xs text-gray-400">
          Reminders trigger when you are within this distance of the room.
        </p>
      </div>

      {/* Reminders */}
      <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Reminders
        </h2>

        {/* Add reminder form */}
        <form
          onSubmit={handleAddReminder}
          className="mb-4 flex gap-3"
        >
          <input
            type="text"
            value={newReminderText}
            onChange={(e) => setNewReminderText(e.target.value)}
            placeholder="Take out the trash..."
            className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-base placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            autoFocus
          />
          <button
            type="submit"
            disabled={addingReminder || !newReminderText.trim()}
            className="rounded-xl bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
          >
            {addingReminder ? "..." : "Add"}
          </button>
        </form>

        {/* Reminder list */}
        {reminders.length === 0 ? (
          <p className="py-4 text-center text-gray-400">
            No reminders yet. Add one above.
          </p>
        ) : (
          <ul className="space-y-2">
            {reminders.map((reminder) => (
              <li
                key={reminder.id}
                className="flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-3"
              >
                {/* Enabled toggle */}
                <button
                  type="button"
                  onClick={() => handleToggleReminder(reminder)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    reminder.enabled
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-400"
                  }`}
                  aria-label={
                    reminder.enabled ? "Disable reminder" : "Enable reminder"
                  }
                >
                  {reminder.enabled ? "ON" : "OFF"}
                </button>

                {/* Message */}
                <span
                  className={`min-w-0 flex-1 text-base ${
                    reminder.enabled ? "text-gray-900" : "text-gray-400 line-through"
                  }`}
                >
                  {reminder.message}
                </span>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => handleDeleteReminder(reminder.id)}
                  className="shrink-0 rounded-lg p-2 text-gray-300 transition hover:bg-red-50 hover:text-red-500"
                  aria-label="Delete reminder"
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
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Delete room */}
      <div className="rounded-2xl border border-red-100 bg-red-50 p-5">
        <h2 className="mb-2 text-lg font-semibold text-red-700">
          Delete Room
        </h2>
        <p className="mb-3 text-sm text-red-600">
          This will permanently delete this room and all its reminders.
        </p>
        <button
          type="button"
          onClick={handleDeleteRoom}
          className="rounded-xl border border-red-300 bg-white px-5 py-3 text-base font-semibold text-red-600 transition hover:bg-red-100 active:scale-95"
        >
          Delete Room
        </button>
      </div>
    </div>
  );
}
