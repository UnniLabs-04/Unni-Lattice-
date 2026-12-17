import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import type { OptionColor, Priority } from '@/types/models';

type Tone = 'neutral' | 'accent' | 'info' | 'success' | 'warn' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'border-line bg-raised text-muted',
  accent: 'border-accent/25 bg-accent/12 text-accent',
  info: 'border-info/25 bg-info/12 text-info',
  success: 'border-success/25 bg-success/12 text-success',
  warn: 'border-warn/25 bg-warn/12 text-warn',
  danger: 'border-danger/25 bg-danger/12 text-danger',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  dot = false,
  title,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  dot?: boolean;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 truncate rounded-md border px-1.5 py-[2px] text-[11.5px] font-medium leading-4',
        TONES[tone],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

export function optionTone(color: OptionColor): Tone {
  return color;
}

const PRIORITY_TONE: Record<Priority, Tone> = {
  low: 'neutral',
  medium: 'info',
  high: 'danger',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const tone = PRIORITY_TONE[priority];
  return (
    <Badge tone={tone} dot title={`${priority} priority`}>
      {priority.charAt(0).toUpperCase() + priority.slice(1)}
    </Badge>
  );
}
