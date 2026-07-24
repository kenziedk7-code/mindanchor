import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import {
  listRoomsFn,
  createRoomFn,
  deleteRoomFn,
  getRoomCountFn,
  type Room,
} from "~/lib/room-fns";
import { useGeolocation } from "~/lib/geolocation";
import { RoomListSkeleton } from "~/components/Skeleton";
import { useToast } from "~/components/ToastContainer";

export const Route = createFileRoute("/app/rooms")({
  component: RoomsPage,
});

const FREE_ROOM_LIMIT = 3;

function RoomsPage() {
  const navigate = useNavigate();
  const { setRooms, permissionState, requestPermission } = useGeolocation();
  const { addToast } = useToast();

  const [rooms, setRoomsState] = useState<Room[]>([]);
  const [roomCount, setRoomCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formLat, setFormLat] = useState("");
  const [formLng, setFormLng] = useState("");
  const [formRadius, setFormRadius] = useState(15);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    try {
      const [roomsData, count] = await Promise.all([
        listRoomsFn(),
        getRoomCountFn(),
      ]);
      setRoomsState(roomsData);
      setRoomCount(count);
      setRooms(roomsData);
    } catch {
      setError("Failed to load rooms");
      addToast("Failed to load rooms", "error");
    } finally {
      setLoading(false);
    }
  }, [setRooms, addToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const atLimit = roomCount >= FREE_ROOM_LIMIT;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const name = formName.trim();
    if (!name) {
      setFormError("Enter a room name");
      return;
    }

    let lat: number | null = null;
    let lng: number | null = null;

    if (formLat.trim() || formLng.trim()) {
      const parsedLat = parseFloat(formLat.trim());
      const parsedLng = parseFloat(formLng.trim());
      if (isNaN(parsedLat) || isNaN(parsedLng)) {
        setFormError("Enter valid latitude and longitude numbers");
        return;
      }
      lat = parsedLat;
      lng = parsedLng;
    }

    setSaving(true);
    const result = await createRoomFn({
      data: { name, latitude: lat, longitude: lng, radiusMeters: formRadius },
    });

    if ("error" in result && result.error) {
      setFormError(result.error);
      setSaving(false);
      return;
    }

    setFormName("");
    setFormLat("");
    setFormLng("");
    setFormRadius(15);
    setShowForm(false);
    setSaving(false);
    await loadRooms();
  }

  async function handleDelete(roomId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    await deleteRoomFn({ data: { id: roomId } });
    await loadRooms();
  }

  function handleRoomClick(roomId: string) {
    navigate({
      to: "/app/rooms/$roomId",
      params: { roomId },
    });
  }

  // Dismiss error after 3s
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 3000);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div className="skeleton-shimmer h-8 w-24 rounded-lg" />
          <div className="skeleton-shimmer h-10 w-28 rounded-xl" />
        </div>
        <RoomListSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Rooms</h1>
        {!atLimit && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-base font-semibold text-white transition hover:bg-indigo-700 active:scale-95"
          >
            + Add Room
          </button>
        )}
      </div>

      {/* Geolocation permission banner */}
      {permissionState !== "granted" && rooms.some((r) => r.latitude == null) && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p className="text-sm font-medium text-amber-800">
            📍 Location reminders need permission
          </p>
          <p className="mt-1 text-sm text-amber-700">
            Grant location access so room reminders can trigger when you walk
            into a room.
          </p>
          <button
            type="button"
            onClick={requestPermission}
            className="mt-3 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 active:scale-95"
          >
            Enable Location
          </button>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Upgrade prompt */}
      {atLimit && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          <strong>Free tier limit reached</strong> — you have {roomCount} rooms.
          {" "}
          <Link to="/pricing" className="font-semibold underline hover:text-amber-900">
            Upgrade for unlimited rooms
          </Link>
          .
        </div>
      )}

      {/* Add Room Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="mb-6 rounded-2xl border border-gray-200 bg-white p-6"
        >
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            New Room
          </h2>

          <div className="mb-4">
            <label
              htmlFor="room-name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Room name
            </label>
            <input
              id="room-name"
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Kitchen, Office, Garage..."
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              autoFocus
            />
          </div>

          <details className="mb-4">
            <summary className="cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-700">
              Set location manually (optional)
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="room-lat"
                  className="mb-1 block text-xs text-gray-500"
                >
                  Latitude
                </label>
                <input
                  id="room-lat"
                  type="text"
                  value={formLat}
                  onChange={(e) => setFormLat(e.target.value)}
                  placeholder="40.7128"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              <div>
                <label
                  htmlFor="room-lng"
                  className="mb-1 block text-xs text-gray-500"
                >
                  Longitude
                </label>
                <input
                  id="room-lng"
                  type="text"
                  value={formLng}
                  onChange={(e) => setFormLng(e.target.value)}
                  placeholder="-74.0060"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
            </div>
          </details>

          <div className="mb-5">
            <label
              htmlFor="room-radius"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Radius: {formRadius}m
            </label>
            <input
              id="room-radius"
              type="range"
              min={5}
              max={50}
              step={1}
              value={formRadius}
              onChange={(e) => setFormRadius(parseInt(e.target.value, 10))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-xs text-gray-400">
              <span>5m</span>
              <span>50m</span>
            </div>
          </div>

          {formError && (
            <p className="mb-4 text-sm text-red-600">{formError}</p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Room"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormError("");
              }}
              className="rounded-xl bg-gray-100 px-6 py-3 text-base font-medium text-gray-700 transition hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Room Cards */}
      {rooms.length === 0 && !showForm && (
        <div className="rounded-2xl py-20 text-center">
          <div className="mb-4 text-5xl" aria-hidden>
            📍
          </div>
          <p className="text-lg font-medium text-gray-500">
            No rooms yet
          </p>
          <p className="mt-1 text-sm text-gray-400">
            Add your first room to set up location reminders.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {rooms.map((room) => {
          const hasLocation = room.latitude != null && room.longitude != null;
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => handleRoomClick(room.id)}
              className="flex w-full flex-col gap-2 rounded-2xl border border-gray-200 bg-white px-5 py-4 text-left transition active:scale-[0.98] hover:border-gray-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="truncate text-lg font-semibold text-gray-900">
                  {room.name}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleDelete(room.id, e)}
                  className="shrink-0 rounded-lg p-1.5 text-gray-300 transition hover:bg-red-50 hover:text-red-500"
                  aria-label={`Delete ${room.name}`}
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
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-gray-500">
                  {hasLocation ? "📍 Location captured" : "⚠️ Not set"}
                </span>
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                  {(room.reminder_count ?? 0)} reminder{(room.reminder_count ?? 0) !== 1 ? "s" : ""}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
