import { forwardRef } from 'react';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  ({ error, className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-primary-500/20 ${
        error
          ? 'border-red-300 focus:border-red-500'
          : 'border-slate-300 focus:border-primary-500'
      } ${className}`}
      {...props}
    />
  ),
);

FormInput.displayName = 'FormInput';

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ error, className = '', ...props }, ref) => (
    <textarea
      ref={ref}
      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-primary-500/20 ${
        error
          ? 'border-red-300 focus:border-red-500'
          : 'border-slate-300 focus:border-primary-500'
      } ${className}`}
      {...props}
    />
  ),
);

FormTextarea.displayName = 'FormTextarea';

interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ error, className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-primary-500/20 ${
        error
          ? 'border-red-300 focus:border-red-500'
          : 'border-slate-300 focus:border-primary-500'
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  ),
);

FormSelect.displayName = 'FormSelect';
