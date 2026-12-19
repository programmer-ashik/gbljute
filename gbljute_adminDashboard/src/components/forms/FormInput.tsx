import { forwardRef } from 'react';

const fieldClass = (error: boolean | undefined, className: string) =>
  `input-base ${error ? '!border-error' : ''} ${className}`.trim();

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  ({ error, className = '', ...props }, ref) => (
    <input ref={ref} aria-invalid={error || undefined} className={fieldClass(error, className)} {...props} />
  ),
);

FormInput.displayName = 'FormInput';

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ error, className = '', ...props }, ref) => (
    <textarea ref={ref} aria-invalid={error || undefined} className={fieldClass(error, className)} {...props} />
  ),
);

FormTextarea.displayName = 'FormTextarea';

interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ error, className = '', children, ...props }, ref) => (
    <select ref={ref} aria-invalid={error || undefined} className={fieldClass(error, className)} {...props}>
      {children}
    </select>
  ),
);

FormSelect.displayName = 'FormSelect';
