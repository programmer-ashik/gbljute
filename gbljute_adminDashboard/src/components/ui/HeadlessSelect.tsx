import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { Icon } from './Icon';

/**
 * The admin's dropdowns. Every dropdown uses these (Headless UI Listbox), not a native <select>:
 * keyboard and screen-reader support come from Headless UI, the look matches .input-base.
 */
export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  /** Indents the option (category levels): 0 = top level. */
  depth?: number;
}

type BaseProps = {
  options: SelectOption[];
  disabled?: boolean;
  error?: boolean;
  placeholder?: string;
  /** Lets a <label htmlFor> or FormField point at the dropdown. */
  id?: string;
  /** Needed when no visible label points at the dropdown through `id`. */
  'aria-label'?: string;
  /** "sm" for toolbars (zoom, language…). */
  size?: 'sm' | 'md';
  /** Extra classes for the button, e.g. a width. */
  className?: string;
};

const buttonClass = ({ error, size, className = '' }: Pick<BaseProps, 'error' | 'size' | 'className'>) =>
  `input-base flex items-center justify-between gap-2 text-left ${size === 'sm' ? 'py-1.5' : ''} ${error ? 'border-error' : ''} ${className}`.trim();

const panelClass =
  'z-50 max-h-72 min-w-[var(--button-width)] overflow-y-auto rounded-lg border border-border-default bg-surface-card p-1 shadow-lg outline-none [--anchor-gap:4px] empty:invisible';

const Chevron = () => <Icon name="chevronDown" size={16} className="shrink-0 text-muted-text" />;

export function HeadlessSelect({
  value,
  onChange,
  options,
  disabled,
  error,
  placeholder = 'Select an option',
  id,
  size,
  className,
  'aria-label': ariaLabel,
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Listbox value={value} onChange={onChange} disabled={disabled}>
      <ListboxButton id={id} aria-label={ariaLabel} aria-invalid={error || undefined} className={buttonClass({ error, size, className })}>
        <span className={`truncate ${selected ? 'text-heading' : 'text-muted-text'}`}>{selected?.label ?? placeholder}</span>
        <Chevron />
      </ListboxButton>
      <ListboxOptions anchor="bottom start" className={panelClass}>
        {options.map((option) => (
          <ListboxOption
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            style={option.depth ? { paddingLeft: `${0.75 + option.depth * 1.25}rem` } : undefined}
            className="flex cursor-pointer items-start gap-2 rounded-md px-3 py-2 text-sm text-primaryText data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[focus]:bg-surface-foreground data-[selected]:font-medium data-[selected]:text-accent"
          >
            {({ selected: isSelected }) => (
              <>
                <span aria-hidden="true" className="mt-0.5 w-4 shrink-0">{isSelected ? <Icon name="check" size={14} /> : null}</span>
                <span className="min-w-0">
                  <span className="block break-words">{option.label}</span>
                  {option.description && <span className="mt-0.5 block text-xs font-normal text-muted-text">{option.description}</span>}
                </span>
              </>
            )}
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}

export function HeadlessMultiSelect({
  value,
  onChange,
  options,
  disabled,
  error,
  placeholder = 'Select…',
  id,
  size,
  className,
  'aria-label': ariaLabel,
}: BaseProps & {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const chosen = options.filter((option) => value.includes(option.value));
  const summary = chosen.length === 0 ? placeholder : chosen.length <= 2 ? chosen.map((o) => o.label).join(', ') : `${chosen.length} selected`;
  return (
    <Listbox value={value} onChange={onChange} disabled={disabled} multiple>
      <ListboxButton id={id} aria-label={ariaLabel} aria-invalid={error || undefined} className={buttonClass({ error, size, className })}>
        <span className={`truncate ${chosen.length ? 'text-heading' : 'text-muted-text'}`}>{summary}</span>
        <Chevron />
      </ListboxButton>
      <ListboxOptions anchor="bottom start" className={panelClass}>
        {options.map((option) => (
          <ListboxOption
            key={option.value}
            value={option.value}
            style={option.depth ? { paddingLeft: `${0.75 + option.depth * 1.25}rem` } : undefined}
            className={`flex cursor-pointer items-center gap-2 ${option.depth ? '' : 'font-medium'}  rounded-md px-3 py-2 text-sm text-primaryText data-[focus]:bg-surface-foreground data-[selected]:text-accent`}
          >
            <span aria-hidden="true" className="w-4 shrink-0">{value.includes(option.value) ? <Icon name="check" size={14} /> : null}</span>
            <span className="truncate">{option.label}</span>
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}
