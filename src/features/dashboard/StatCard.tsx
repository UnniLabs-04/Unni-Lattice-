import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export function StatCard({
  label,
  value,
  hint,
  icon,
  to,
  accent = false,
  loading = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: ReactNode;
  to?: string;
  accent?: boolean;
  loading?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11.5px] font-medium uppercase tracking-wider text-faint">{label}</span>
        <span
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border',
            accent ? 'border-accent/25 bg-accent/12 text-accent' : 'border-line bg-raised text-muted',
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        {loading ? (
          <span className="inline-block h-7 w-10 animate-pulse rounded bg-raised" />
        ) : (
          <span className="text-[26px] font-semibold leading-none tracking-tight text-ink tabular-nums">{value}</span>
        )}
        {hint ? <span className="truncate text-[11.5px] text-faint">{hint}</span> : null}
      </div>
    </>
  );

  const base = 'group relative flex flex-col rounded-xl border border-line bg-surface p-3.5 transition-colors';

  if (!to) return <div className={base}>{body}</div>;

  return (
    <Link to={to} className={cn(base, 'hover:border-line-strong hover:bg-raised/40')}>
      {body}
      <ArrowUpRight
        size={13}
        className="absolute bottom-3 right-3 text-faint opacity-0 transition-opacity group-hover:opacity-100"
        aria-hidden
      />
    </Link>
  );
}
