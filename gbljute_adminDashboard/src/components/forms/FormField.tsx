import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';

interface FormFieldProps {
  label: string;
  error?: string;
  children: ReactNode;
  required?: boolean;
  tooltip?: string;
  /** Short help text under the field. */
  hint?: ReactNode;
  /** id of the input, so clicking the label focuses it. */
  htmlFor?: string;
}

export function FormField({ label, error, children, required, tooltip, hint, htmlFor }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center text-sm font-medium text-heading">
        <label htmlFor={htmlFor}>
          {label}
          {required && (
            <span className="ml-0.5 text-error" aria-hidden="true">
              *
            </span>
          )}
          {required && <span className="sr-only"> (required)</span>}
        </label>
        {tooltip && <FieldTooltip text={tooltip} />}
      </div>
      {children}
      {hint && !error && <p className="text-xs text-muted-text">{hint}</p>}
      {error && (
        <p className="flex items-center gap-1 text-sm text-error">
          <Icon name="alertCircle" size={14} />
          {error}
        </p>
      )}
    </div>
  );
}

function FieldTooltip({ text }: { text: string }) {
  return (
    <span className="group relative ml-1.5 inline-flex">
      <button
        type="button"
        className="flex h-5 w-5 items-center justify-center rounded-full text-muted-text hover:bg-surface-foreground hover:text-heading"
        aria-label={`Help: ${text}`}
      >
        <Icon name="info" size={14} />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-30 mt-1.5 w-56 -translate-x-1/2 rounded-md bg-ink px-2.5 py-2 text-xs font-normal leading-relaxed text-white opacity-0 shadow-popover transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}
