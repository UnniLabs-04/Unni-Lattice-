import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';

export interface MenuProps {
  trigger: ReactElement<{ onClick?: (event: React.MouseEvent) => void; 'aria-expanded'?: boolean; 'aria-haspopup'?: string }>;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: 'start' | 'end';
  className?: string;
  label?: string;
}

/**
 * Lightweight popover menu: closes on outside click, Escape, or selection.
 * Positioned with fixed coordinates so it never gets clipped by scrollers.
 */
export function Menu({ trigger, children, align = 'end', className, label }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; minWidth: number }>({ top: 0, left: 0, minWidth: 180 });
  const anchorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback(() => setOpen(false), []);

  const reposition = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const panel = panelRef.current;
    const panelWidth = panel?.offsetWidth ?? 200;
    const panelHeight = panel?.offsetHeight ?? 0;
    const margin = 8;
    let left = align === 'end' ? anchor.right - panelWidth : anchor.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - panelWidth - margin));
    let top = anchor.bottom + 6;
    if (top + panelHeight > window.innerHeight - margin) {
      top = Math.max(margin, anchor.top - panelHeight - 6);
    }
    setCoords({ top, left, minWidth: Math.max(anchor.width, 180) });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    const raf = requestAnimationFrame(reposition);
    return () => cancelAnimationFrame(raf);
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      const first = panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])');
      first?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const onPanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const next = items[(currentIndex + delta + items.length) % items.length];
    next?.focus();
  };

  const triggerEl = cloneElement(trigger, {
    onClick: (event: React.MouseEvent) => {
      event.stopPropagation();
      trigger.props.onClick?.(event);
      setOpen((prev) => !prev);
    },
    'aria-expanded': open,
    'aria-haspopup': 'menu',
  });

  return (
    <>
      <span ref={anchorRef} className="contents">
        {triggerEl}
      </span>
      {open
        ? createPortal(
          <div
            ref={panelRef}
            id={menuId}
            role="menu"
            aria-label={label}
            onKeyDown={onPanelKeyDown}
            style={{ top: coords.top, left: coords.left, minWidth: coords.minWidth }}
            className={cn(
              'fixed z-[65] max-h-[min(420px,70vh)] overflow-y-auto rounded-lg border border-line bg-overlay p-1 shadow-float animate-pop-in',
              className,
            )}
          >
            {typeof children === 'function' ? children(close) : children}
          </div>,
          document.body,
        )
        : null}
    </>
  );
}

export interface MenuItemProps {
  icon?: ReactNode;
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export function MenuItem({ icon, children, onSelect, danger, disabled, shortcut }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-md px-2.5 py-[7px] text-left text-[13px] transition-colors',
        'focus:bg-raised focus:outline-none disabled:cursor-not-allowed disabled:opacity-45',
        danger ? 'text-danger hover:bg-danger/10' : 'text-ink hover:bg-raised',
      )}
    >
      {icon ? <span className="shrink-0 text-muted [.text-danger_&]:text-danger">{icon}</span> : null}
      <span className="flex-1 truncate">{children}</span>
      {shortcut ? <span className="kbd shrink-0">{shortcut}</span> : null}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="my-1 h-px bg-line" role="separator" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-wider text-faint">{children}</div>;
}
