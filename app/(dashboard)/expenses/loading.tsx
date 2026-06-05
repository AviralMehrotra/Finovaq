import { Skeleton } from "@/components/ui/skeleton";

export default function ExpensesLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Title Header Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-32 bg-slate-200 dark:bg-zinc-800" />
        <Skeleton className="h-8 w-64 bg-slate-200 dark:bg-zinc-800" />
        <Skeleton className="h-4 w-full max-w-xl bg-slate-200 dark:bg-zinc-800" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Skeleton */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-3 w-28 bg-slate-200 dark:bg-zinc-800" />
            <Skeleton className="h-16 w-full bg-slate-200 dark:bg-zinc-800" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24 bg-slate-200 dark:bg-zinc-800" />
              <Skeleton className="h-11 w-full bg-slate-200 dark:bg-zinc-800" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3 w-24 bg-slate-200 dark:bg-zinc-800" />
              <Skeleton className="h-11 w-full bg-slate-200 dark:bg-zinc-800" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-28 bg-slate-200 dark:bg-zinc-800" />
            <Skeleton className="h-28 w-full bg-slate-200 dark:bg-zinc-800" />
          </div>
          <Skeleton className="h-12 w-full bg-slate-200 dark:bg-zinc-800" />
        </div>

        {/* Side Panel Skeletons */}
        <div className="lg:col-span-4 space-y-6">
          <Skeleton className="h-[260px] w-full bg-slate-200 dark:bg-zinc-800 rounded-3xl" />
          <Skeleton className="h-[220px] w-full bg-slate-200 dark:bg-zinc-800 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
