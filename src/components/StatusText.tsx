import type { ProjectStatus } from '../types';

const STATUS_STYLE: Record<ProjectStatus, { text: string; marker: string }> = {
  'Not Started': {
    text: 'text-zinc-600',
    marker: 'bg-zinc-400',
  },
  'In Progress': {
    text: 'text-blue-700',
    marker: 'bg-blue-600',
  },
  Submitted: {
    text: 'text-indigo-700',
    marker: 'bg-indigo-600',
  },
  'Under Review': {
    text: 'text-amber-700',
    marker: 'bg-amber-600',
  },
  Completed: {
    text: 'text-emerald-700',
    marker: 'bg-emerald-600',
  },
};

export function StatusText({ status }: { status: ProjectStatus }) {
  const style = STATUS_STYLE[status] || STATUS_STYLE['Not Started'];
  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap ${style.text}`}>
      <span className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${style.marker}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
