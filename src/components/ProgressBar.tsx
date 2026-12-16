export function ProgressBar({
  value,
  showLabel = true,
}: {
  value: number;
  showLabel?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value || 0)));
  const fillClass = clamped === 100 ? 'bg-emerald-600' : 'bg-zinc-900';

  return (
    <div className="flex items-center gap-3 w-full">
      <div className="flex-1 h-1.5 bg-zinc-200 rounded-[2px] overflow-hidden">
        <div
          className={`h-full ${fillClass} transition-all duration-200`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-mono-tabular text-zinc-600 w-9 text-right shrink-0">
          {clamped}%
        </span>
      )}
    </div>
  );
}
