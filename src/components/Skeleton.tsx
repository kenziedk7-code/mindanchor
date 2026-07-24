import type { ReactNode } from "react";

function Shimmer({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} />;
}

/** Row skeleton for task list items */
export function TaskRowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-3">
      <div className="h-6 w-6 shrink-0 rounded-md bg-gray-100" />
      <div className="min-w-0 flex-1 space-y-2">
        <Shimmer className="h-4 w-3/4" />
        <Shimmer className="h-3 w-1/4" />
      </div>
      <Shimmer className="h-4 w-4" />
    </div>
  );
}

/** Multiple task row skeletons */
export function TaskListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-1">
      {Array.from({ length: count }).map((_, i) => (
        <TaskRowSkeleton key={i} />
      ))}
    </div>
  );
}

/** Card skeleton for timer presets */
export function TimerCardSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white px-5 py-4">
      <Shimmer className="h-10 w-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Shimmer className="h-4 w-1/2" />
        <Shimmer className="h-3 w-1/4" />
      </div>
    </div>
  );
}

/** Multiple timer card skeletons */
export function TimerListSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <TimerCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Card skeleton for rooms */
export function RoomCardSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-gray-100 bg-white px-5 py-4">
      <div className="flex items-center justify-between">
        <Shimmer className="h-5 w-2/3" />
        <div className="h-5 w-5" />
      </div>
      <div className="flex items-center gap-3">
        <Shimmer className="h-3 w-24" />
        <Shimmer className="h-3 w-12 rounded-full" />
      </div>
    </div>
  );
}

/** Multiple room card skeletons */
export function RoomListSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <RoomCardSkeleton key={i} />
      ))}
    </div>
  );
}
