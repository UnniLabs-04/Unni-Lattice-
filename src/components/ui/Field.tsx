import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/utils/cn';
import { useId } from 'react';

interface BaseProps {
  label?: string;
  error?: string | null;
  hint?: string;
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & BaseProps>(
  function TextInput({ label, error, hint, className, id, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <div>
        {label ? (
          <label htmlFor={inputId} className="label">
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn('field', error && 'border-danger/60 focus:border-danger/70 focus:ring-danger/20', className)}
          {...rest}
        />
        {error ? (
          <p className="mt-1 text-[12px] text-danger" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-[12px] text-faint">{hint}</p>
        ) : null}
      </div>
    );
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & BaseProps>(
  function TextArea({ label, error, hint, className, id, rows = 3, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <div>
        {label ? (
          <label htmlFor={inputId} className="label">
            {label}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          className={cn('field resize-y', error && 'border-danger/60', className)}
          {...rest}
        />
        {error ? (
          <p className="mt-1 text-[12px] text-danger" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-[12px] text-faint">{hint}</p>
        ) : null}
      </div>
    );
  },
);

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & BaseProps>(
  function SelectInput({ label, error, hint, className, id, children, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <div>
        {label ? (
          <label htmlFor={inputId} className="label">
            {label}
          </label>
        ) : null}
        <select
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn('field cursor-pointer appearance-none bg-[length:14px] pr-8', className)}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239a9eab' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.6rem center',
          }}
          {...rest}
        >
          {children}
        </select>
        {error ? (
          <p className="mt-1 text-[12px] text-danger" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-[12px] text-faint">{hint}</p>
        ) : null}
      </div>
    );
  },
);

export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
  className,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-ink',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      <span className="relative inline-flex h-[16px] w-[16px] shrink-0 items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[4px] border border-line-strong bg-canvas transition-colors checked:border-accent checked:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed"
        />
        <svg
          viewBox="0 0 16 16"
          className="pointer-events-none relative h-3 w-3 text-white opacity-0 peer-checked:opacity-100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M3 8.5 6.2 11.5 13 4.5" />
        </svg>
      </span>
      {label ? <span>{label}</span> : null}
    </label>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
      {message}
    </p>
  );
}
