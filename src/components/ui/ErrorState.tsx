import { AlertOctagon, RotateCw } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  compact = false,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={
        compact
          ? 'flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/[0.06] px-4 py-3'
          : 'flex flex-col items-center gap-3 rounded-xl border border-danger/30 bg-danger/[0.06] px-6 py-10 text-center'
      }
    >
      <AlertOctagon size={18} className="mt-0.5 shrink-0 text-danger" />
      <div className={compact ? 'min-w-0 flex-1' : ''}>
        <p className="text-[13.5px] font-semibold text-ink">{title}</p>
        {message ? <p className="mt-1 break-words text-[13px] text-muted">{message}</p> : null}
        {onRetry ? (
          <Button size="sm" variant="secondary" icon={<RotateCw size={14} />} onClick={onRetry} className="mt-3">
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
}
