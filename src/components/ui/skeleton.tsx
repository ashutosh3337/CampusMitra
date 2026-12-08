import * as React from 'react';
import { cn } from '../../lib/utils';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/90',
        className
      )}
      {...props}
    />
  );
}

export function TicketListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading facility tickets">
      <span className="sr-only">Loading facility tickets...</span>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <div className="space-y-2.5 flex-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-5 w-3/4 max-w-md" />
            <Skeleton className="h-3.5 w-1/2 max-w-xs" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-7 w-20 rounded-md" />
            <Skeleton className="h-9 w-24 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
