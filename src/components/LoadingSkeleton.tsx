export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-white border border-zinc-200 rounded-md overflow-hidden">
      <div className="border-b border-zinc-200 px-5 py-3 bg-zinc-50">
        <div className="h-3 w-36 bg-zinc-200 rounded animate-pulse" />
      </div>
      <div className="divide-y divide-zinc-200">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-1/3 bg-zinc-200 rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-zinc-100 rounded animate-pulse" />
            </div>
            <div className="h-3 w-20 bg-zinc-100 rounded animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
