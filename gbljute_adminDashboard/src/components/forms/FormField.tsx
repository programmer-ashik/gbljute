import type { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  error?: string;
  children: ReactNode;
  required?: boolean;
  tooltip?: string;
}

export function FormField({ label, error, children, required, tooltip }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center text-sm font-medium text-slate-700">
        <span>
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </span>
        {tooltip && <FieldTooltip text={tooltip} />}
      </div>
      {children}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function FieldTooltip({ text }: { text: string }) {
  return (
    <span className="group relative ml-1.5 inline-flex">
      <button
        type="button"
        className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
        aria-label={text}
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-30 mt-1.5 w-56 -translate-x-1/2 rounded-md bg-heading px-2.5 py-2 text-xs font-normal leading-relaxed text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}
