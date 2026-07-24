import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import {
  getTasksFn,
  updateTaskFn,
  deleteTaskFn,
  getRoomsFn,
  type Task,
  type Room,
} from "~/lib/task-fns";

export const Route = createFileRoute("/app/tasks/$taskId")({
  component: TaskDetailPage,
});

function TaskDetailPage() {
  const { taskId } = Route.useParams();
  const navigate = useNavigate();

  const [task, setTask] = useState<Task | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState("medium");
  const [status, setStatus] = useState("todo");
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>("");
  const [roomId, setRoomId] = useState<string>("");

  useEffect(() => {
    async function load() {
      try {
        const [taskList, roomList] = await Promise.all([
          getTasksFn(),
          getRoomsFn(),
        ]);
        const found = taskList.find((t) => t.id === taskId);
        if (!found) {
          setNotFound(true);
          return;
        }
        setTask(found);
        setTitle(found.title);
        setNotes(found.notes ?? "");
        setPriority(found.priority ?? "medium");
        setStatus(found.status ?? "todo");
        setEstimatedMinutes(found.estimated_minutes?.toString() ?? "");
        setRoomId(found.room_id ?? "");
        setRooms(roomList);
      } catch (e) {
        setError("Failed to load task");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [taskId]);

  const hasChanges = useCallback(() => {
    if (!task) return false;
    return (
      title.trim() !== task.title ||
      notes !== (task.notes ?? "") ||
      priority !== task.priority ||
      status !== task.status ||
      estimatedMinutes !== (task.estimated_minutes?.toString() ?? "") ||
      roomId !== (task.room_id ?? "")
    );
  }, [task, title, notes, priority, status, estimatedMinutes, roomId]);

  const handleSave = useCallback(async () => {
    if (!task || !hasChanges()) return;
    setSaving(true);
    setError(null);

    const updates: Record<string, unknown> = { id: task.id };
    if (title.trim() !== task.title) updates.title = title.trim();
    if (notes !== (task.notes ?? "")) updates.notes = notes;
    if (priority !== task.priority) updates.priority = priority;
    if (status !== task.status) updates.status = status;
    const estMin = estimatedMinutes === "" ? null : parseInt(estimatedMinutes, 10);
    if (estMin !== (task.estimated_minutes ?? null)) {
      updates.estimated_minutes = estMin;
    }
    const rId = roomId === "" ? null : roomId;
    if (rId !== (task.room_id ?? null)) {
      updates.room_id = rId;
    }

    try {
      const result = await updateTaskFn({
        data: updates as Parameters<typeof updateTaskFn>[0]["data"],
      });
      if (result.error) {
        setError(result.error);
      } else if (result.task) {
        setTask(result.task);
        setTitle(result.task.title);
        setNotes(result.task.notes ?? "");
        setPriority(result.task.priority);
        setStatus(result.task.status);
        setEstimatedMinutes(result.task.estimated_minutes?.toString() ?? "");
        setRoomId(result.task.room_id ?? "");
      }
    } catch (e) {
      setError("Failed to save");
    } finally {
      setSaving(false);
    }
  }, [task, title, notes, priority, status, estimatedMinutes, roomId, hasChanges]);

  const handleDelete = useCallback(async () => {
    if (!task) return;
    setSaving(true);
    try {
      await deleteTaskFn({ data: { id: task.id } });
      navigate({ to: "/app/tasks" });
    } catch (e) {
      setError("Failed to delete task");
      setSaving(false);
      setShowDeleteConfirm(false);
    }
  }, [task, navigate]);

  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 4000);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="mb-4 text-lg text-gray-500">Task not found</p>
        <Link to="/app/tasks" className="font-medium text-indigo-600 hover:underline">
          &larr; Back to tasks
        </Link>
      </div>
    );
  }

  if (!task) return null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link
        to="/app/tasks"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-700"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to tasks
      </Link>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="mb-5">
          <label className="mb-1 block text-sm font-medium text-gray-500">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-lg font-medium placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div className="mb-5">
          <label className="mb-1 block text-sm font-medium text-gray-500">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes..."
            rows={4}
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-base placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-500">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-500">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="todo">To Do</option>
              <option value="done">Done</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-500">Estimated minutes</label>
            <input
              type="number"
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              placeholder="e.g. 25"
              min="1"
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-base placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-500">Room</label>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="">None</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mb-6 rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-xs text-gray-400">
          Created {new Date(task.created_at).toLocaleDateString()} &middot;{" "}
          Updated {new Date(task.updated_at).toLocaleDateString()}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Delete
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!hasChanges() || saving}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="mx-4 w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-2 text-lg font-semibold">Delete task?</h3>
            <p className="mb-5 text-sm text-gray-500">
              &ldquo;{task.title}&rdquo; will be permanently removed.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
              >
                {saving ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
