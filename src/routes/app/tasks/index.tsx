import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  getTasksFn,
  createTaskFn,
  updateTaskFn,
  deleteTaskFn,
  brainDumpFn,
  reorderTasksFn,
  getUserTierFn,
  type Task,
} from "~/lib/task-fns";
import { TaskListSkeleton } from "~/components/Skeleton";
import { useToast } from "~/components/ToastContainer";

export const Route = createFileRoute("/app/tasks/")({
  component: TasksPage,
});

function priorityBadge(priority: string) {
  const map: Record<string, string> = {
    urgent: "bg-red-100 text-red-800 border-red-200",
    high: "bg-orange-100 text-orange-800 border-orange-200",
    medium: "bg-blue-100 text-blue-800 border-blue-200",
    low: "bg-gray-100 text-gray-600 border-gray-200",
  };
  return map[priority] ?? map.medium;
}

function priorityDot(priority: string) {
  const map: Record<string, string> = {
    urgent: "bg-red-500",
    high: "bg-orange-500",
    medium: "bg-blue-500",
    low: "bg-gray-400",
  };
  return map[priority] ?? map.medium;
}

function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [brainDumpMode, setBrainDumpMode] = useState(false);
  const [brainDumpText, setBrainDumpText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tier, setTier] = useState<{ tier: string; taskCount: number }>({
    tier: "free",
    taskCount: 0,
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropOverId, setDropOverId] = useState<string | null>(null);
  const [popCheckboxId, setPopCheckboxId] = useState<string | null>(null);
  const [enteringIds, setEnteringIds] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { addToast } = useToast();

  // load tasks
  useEffect(() => {
    async function load() {
      try {
        const [taskList, tierInfo] = await Promise.all([
          getTasksFn(),
          getUserTierFn(),
        ]);
        setTasks(taskList);
        setTier(tierInfo);
      } catch (e) {
        addToast("Failed to load tasks", "error");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [addToast]);

  // focus input on mount and after brain dump toggle
  useEffect(() => {
    if (brainDumpMode) {
      textareaRef.current?.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [brainDumpMode]);

  const showUpgradePrompt = tier.tier === "free" && tier.taskCount >= 15;

  // ---- create task optimistic ----
  const handleAddTask = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const title = newTitle.trim();
      if (!title) return;
      if (showUpgradePrompt) return;

      // optimistic temp id
      const tempId = `temp-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const tempTask: Task = {
        id: tempId,
        user_id: "",
        title,
        notes: null,
        priority: "medium",
        status: "todo",
        due_date: null,
        estimated_minutes: null,
        room_id: null,
        sort_order: tasks.length,
        created_at: now,
        updated_at: now,
      };

      setTasks((prev) => [...prev, tempTask]);
      setNewTitle("");
      setTier((prev) => ({ ...prev, taskCount: prev.taskCount + 1 }));
      // Mark for enter animation
      setEnteringIds((prev) => new Set(prev).add(tempId));
      // Remove enter class after animation
      setTimeout(() => {
        setEnteringIds((prev) => {
          const next = new Set(prev);
          next.delete(tempId);
          return next;
        });
      }, 300);
      inputRef.current?.focus();

      try {
        const result = await createTaskFn({ data: { title } });
        if (result.error) {
          // rollback
          setTasks((prev) => prev.filter((t) => t.id !== tempId));
          setTier((prev) => ({ ...prev, taskCount: prev.taskCount - 1 }));
          addToast(result.error, "error");
        } else if (result.task) {
          setTasks((prev) =>
            prev.map((t) => (t.id === tempId ? result.task! : t)),
          );
        }
      } catch (e) {
        setTasks((prev) => prev.filter((t) => t.id !== tempId));
        setTier((prev) => ({ ...prev, taskCount: prev.taskCount - 1 }));
        addToast("Failed to create task", "error");
      }
    },
    [newTitle, tasks.length, showUpgradePrompt, addToast],
  );

  // ---- toggle status optimistic ----
  const handleToggle = useCallback(async (task: Task) => {
    const newStatus = task.status === "todo" ? "done" : "todo";

    // Pop animation on checkbox
    setPopCheckboxId(task.id);
    setTimeout(() => setPopCheckboxId(null), 250);

    // optimistic
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)),
    );

    try {
      await updateTaskFn({ data: { id: task.id, status: newStatus } });
    } catch (e) {
      // rollback
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: task.status } : t,
        ),
      );
      addToast("Failed to update task", "error");
    }
  }, [addToast]);

  // ---- delete task optimistic ----
  const handleDelete = useCallback(async (task: Task) => {
    // optimistic
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    setTier((prev) => ({ ...prev, taskCount: Math.max(0, prev.taskCount - 1) }));

    try {
      await deleteTaskFn({ data: { id: task.id } });
    } catch (e) {
      // rollback
      setTasks((prev) => {
        const exists = prev.find((t) => t.id === task.id);
        if (exists) return prev;
        return [...prev, task].sort((a, b) => a.sort_order - b.sort_order);
      });
      setTier((prev) => ({ ...prev, taskCount: prev.taskCount + 1 }));
      addToast("Failed to delete task", "error");
    }
  }, [addToast]);

  // ---- brain dump ----
  const handleBrainDump = useCallback(async () => {
    const lines = brainDumpText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) return;

    // optimistic: add temp tasks
    const now = new Date().toISOString();
    const tempTasks: Task[] = lines.map((title, i) => ({
      id: `temp-bd-${crypto.randomUUID()}`,
      user_id: "",
      title,
      notes: null,
      priority: "medium",
      status: "todo",
      due_date: null,
      estimated_minutes: null,
      room_id: null,
      sort_order: tasks.length + i,
      created_at: now,
      updated_at: now,
    }));

    setTasks((prev) => [...prev, ...tempTasks]);
    setBrainDumpText("");
    setBrainDumpMode(false);
    setTier((prev) => ({ ...prev, taskCount: prev.taskCount + tempTasks.length }));

    try {
      const result = await brainDumpFn({ data: { titles: lines } });
      if (result.tasks && result.tasks.length > 0) {
        setTasks((prev) => {
          const nonTemp = prev.filter((t) => !t.id.startsWith("temp-bd-"));
          const realFromServer = result.tasks as Task[];
          const merged = [...nonTemp, ...realFromServer].sort(
            (a, b) => a.sort_order - b.sort_order,
          );
          return merged;
        });
        const tierInfo = await getUserTierFn();
        setTier(tierInfo);
      }
    } catch (e) {
      setTasks((prev) => prev.filter((t) => !t.id.startsWith("temp-bd-")));
      addToast("Failed to process brain dump", "error");
    }
  }, [brainDumpText, tasks.length, addToast]);

  // ---- drag to reorder ----
  const handleDragStart = useCallback((e: React.DragEvent, taskId: string) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", taskId);
    setDragId(taskId);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, taskId: string) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (taskId !== dragId) {
        setDropOverId(taskId);
      }
    },
    [dragId],
  );

  const handleDragLeave = useCallback(() => {
    setDropOverId(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, targetId: string) => {
      e.preventDefault();
      const sourceId = e.dataTransfer.getData("text/plain");
      setDragId(null);
      setDropOverId(null);

      if (sourceId === targetId) return;

      setTasks((prev) => {
        const newTasks = [...prev];
        const srcIdx = newTasks.findIndex((t) => t.id === sourceId);
        const tgtIdx = newTasks.findIndex((t) => t.id === targetId);
        if (srcIdx === -1 || tgtIdx === -1) return prev;
        const [moved] = newTasks.splice(srcIdx, 1);
        newTasks.splice(tgtIdx, 0, moved);
        return newTasks;
      });

      try {
        setTasks((current) => {
          const orderedIds = current.map((t) => t.id);
          reorderTasksFn({ data: { orderedIds } }).catch(() => {
            addToast("Failed to reorder", "error");
          });
          return current;
        });
      } catch (e) {
        addToast("Failed to reorder", "error");
        const taskList = await getTasksFn();
        setTasks(taskList);
      }
    },
    [addToast],
  );

  const handleDragEnd = useCallback(() => {
    setDragId(null);
    setDropOverId(null);
  }, []);

  // dismiss error after 3s
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 3000);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <div className="mb-6 flex items-center justify-between">
          <div className="skeleton-shimmer h-8 w-24 rounded-lg" />
          <div className="skeleton-shimmer h-9 w-28 rounded-lg" />
        </div>
        <div className="mb-6">
          <div className="skeleton-shimmer h-16 w-full rounded-xl" />
        </div>
        <TaskListSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tasks</h1>
        <button
          type="button"
          onClick={() => {
            setBrainDumpMode(!brainDumpMode);
            setBrainDumpText("");
          }}
          className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
            brainDumpMode
              ? "border-indigo-300 bg-indigo-50 text-indigo-700"
              : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          {brainDumpMode ? "Cancel brain dump" : "Brain dump"}
        </button>
      </div>

      {/* upgrade prompt */}
      {showUpgradePrompt && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Free tier limit reached</strong> &mdash; you have {tier.taskCount}{" "}
          tasks.{" "}
          <Link
            to="/pricing"
            className="font-semibold underline hover:text-amber-900"
          >
            Upgrade to add unlimited tasks
          </Link>
        </div>
      )}

      {/* brain dump mode */}
      {brainDumpMode ? (
        <div className="mb-6 rounded-xl border border-indigo-200 bg-white p-4">
          <p className="mb-2 text-sm text-gray-500">
            Paste your list below &mdash; one item per line. We&apos;ll create a
            task for each.
          </p>
          <textarea
            ref={textareaRef}
            value={brainDumpText}
            onChange={(e) => setBrainDumpText(e.target.value)}
            placeholder={"Buy groceries\nCall dentist\nFinish report"}
            rows={8}
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="button"
            onClick={handleBrainDump}
            disabled={!brainDumpText.trim()}
            className="mt-3 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            Process
          </button>
        </div>
      ) : (
        /* quick-add input */
        <form onSubmit={handleAddTask} className="mb-6">
          <input
            ref={inputRef}
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={
              showUpgradePrompt
                ? "Upgrade to add more tasks"
                : "Add a task... press Enter"
            }
            disabled={showUpgradePrompt}
            className="w-full rounded-xl border border-gray-300 px-5 py-4 text-lg placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-gray-50 disabled:text-gray-400"
            autoFocus
          />
        </form>
      )}

      {/* task list */}
      {tasks.length === 0 ? (
        <div className="py-20 text-center">
          <div className="mb-4 text-5xl" aria-hidden>
            📋
          </div>
          <p className="text-lg font-medium text-gray-500">
            Nothing here yet
          </p>
          <p className="mt-1 text-sm text-gray-400">
            Type something above to get started.
          </p>
        </div>
      ) : (
        <ul className="space-y-1">
          {tasks.map((task) => (
            <li
              key={task.id}
              draggable
              onDragStart={(e) => handleDragStart(e, task.id)}
              onDragOver={(e) => handleDragOver(e, task.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, task.id)}
              onDragEnd={handleDragEnd}
              className={`group flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors cursor-grab active:cursor-grabbing ${
                enteringIds.has(task.id) ? "task-enter" : ""
              } ${
                dragId === task.id
                  ? "opacity-50 border-dashed border-indigo-400 bg-indigo-50"
                  : dropOverId === task.id
                    ? "border-indigo-400 bg-indigo-50"
                    : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              {/* drag handle */}
              <span className="shrink-0 select-none text-gray-300" aria-hidden>
                ⠿
              </span>

              {/* status checkbox */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggle(task);
                }}
                className="shrink-0 focus:outline-none"
                aria-label={
                  task.status === "done" ? "Mark as todo" : "Mark as done"
                }
              >
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors ${
                    popCheckboxId === task.id ? "checkbox-pop" : ""
                  } ${
                    task.status === "done"
                      ? "border-green-500 bg-green-500 text-white"
                      : "border-gray-300 bg-white hover:border-gray-400"
                  }`}
                >
                  {task.status === "done" && (
                    <svg
                      className="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={3}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </div>
              </button>

              {/* task content */}
              <Link
                to="/app/tasks/$taskId"
                params={{ taskId: task.id }}
                className="min-w-0 flex-1"
              >
                <span
                  className={`block truncate text-base ${
                    task.status === "done"
                      ? "text-gray-400 line-through"
                      : "text-gray-900"
                  }`}
                >
                  {task.title}
                </span>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${priorityBadge(task.priority)}`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${priorityDot(task.priority)}`}
                    />
                    {task.priority}
                  </span>
                  {task.room_id && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-500">
                      &#x1F4CD; Room
                    </span>
                  )}
                </div>
              </Link>

              {/* delete button - visible on hover */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(task);
                }}
                className="shrink-0 p-1 text-gray-300 opacity-0 transition-all hover:text-red-500 focus:opacity-100 group-hover:opacity-100"
                aria-label="Delete task"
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
  );
}
