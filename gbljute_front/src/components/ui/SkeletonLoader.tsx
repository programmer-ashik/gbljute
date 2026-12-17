export function SkeletonLoader({ className }: { className: string }) {
  return (
    <div
      aria-hidden='true'
      className={`animate-pulse rounded bg-slate-200/70 ${className}`}
    />
  );
}
