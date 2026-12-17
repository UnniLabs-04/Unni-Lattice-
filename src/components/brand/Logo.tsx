import { useId } from 'react';
import { cn } from '@/utils/cn';

/**
 * LATTICE mark — an original SVG: a 3×3 lattice grid with a filled centre node.
 * Edges are drawn as rounded strokes in the accent colour so the mark reads at
 * 16px (favicon) and at 64px (about page) without needing separate assets.
 */
export function LatticeMark({ size = 28, className }: { size?: number; className?: string }) {
  const gradientId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="LATTICE"
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#b4a8ff" />
          <stop offset="1" stopColor="#6f5ae8" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.25" fill="currentColor" className="text-raised" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.25" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" className="text-ink" />
      <g stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" opacity="0.92">
        <path d="M19 15v34M32 15v34M45 15v34" />
        <path d="M15 20h34M15 32h34M15 44h34" />
      </g>
      <rect x="26.6" y="26.6" width="10.8" height="10.8" rx="2.4" fill={`url(#${gradientId})`} />
    </svg>
  );
}

export function BrandLockup({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LatticeMark size={compact ? 26 : 28} />
      {!compact ? (
        <div className="leading-none">
          <div className="text-[14.5px] font-semibold tracking-[0.14em] text-ink">LATTICE</div>
          <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-faint">local workspace</div>
        </div>
      ) : null}
    </div>
  );
}
