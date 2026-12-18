interface SkeletonProps {
  className?: string;
}

/** Grey placeholder block. Size it with className (h-4 w-32, …). */
export function Skeleton({ className = 'h-4 w-full' }: SkeletonProps) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}

/** Announces loading to screen readers once, wrapping any skeleton layout. */
export function LoadingRegion({ label = 'Loading…', children }: { label?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <span className="block space-y-2">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={`h-3.5 ${index === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </span>
  );
}

/** Table-shaped placeholder while a list loads. */
export function TableSkeleton({ rows = 6, columns = 5, label = 'Loading table…' }: { rows?: number; columns?: number; label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="surface-table">
        <div className="flex gap-4 bg-surface-foreground px-4 py-3">
          {Array.from({ length: columns }, (_, index) => (
            <Skeleton key={index} className="h-3 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex items-center gap-4 border-t border-border-default px-4 py-4">
            {Array.from({ length: columns }, (_, col) => (
              <Skeleton key={col} className={`h-3.5 flex-1 ${col === 0 ? 'max-w-[40%]' : ''}`} />
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

/** Row of stat-card placeholders for dashboards. */
export function StatSkeleton({ count = 4 }: { count?: number }) {
  return (
    <LoadingRegion label="Loading figures…">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="surface-card space-y-3 p-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
