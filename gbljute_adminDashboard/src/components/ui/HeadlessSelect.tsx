import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import type { AnimatedSelectOption } from './AnimatedSelect';

type BaseProps = {
  options: AnimatedSelectOption[];
  disabled?: boolean;
  error?: boolean;
  placeholder?: string;
  'aria-label': string;
};

const buttonClass = (error?: boolean) =>
  `flex w-full items-center justify-between rounded-lg border bg-white px-3 py-2 text-left text-sm outline-none focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 ${error ? 'border-red-300' : 'border-slate-300'}`;

export function HeadlessSelect({ value, onChange, options, disabled, error, placeholder = 'Select an option', 'aria-label': ariaLabel }: BaseProps & {
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Listbox value={value} onChange={onChange} disabled={disabled}>
      <ListboxButton aria-label={ariaLabel} className={buttonClass(error)}>
        <span className="truncate">{selected?.label ?? placeholder}</span><span aria-hidden="true">⌄</span>
      </ListboxButton>
      <ListboxOptions anchor="bottom start" className="z-50 max-h-72 w-[var(--button-width)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg [--anchor-gap:4px]">
        {options.map((option) => (
          <ListboxOption key={option.value} value={option.value} className="cursor-pointer rounded px-3 py-2 text-sm text-primaryText data-focus:bg-slate-100 data-selected:bg-accent-muted data-selected:text-accent">
            {option.label}
            {option.description && <span className="block text-xs text-mutedText">{option.description}</span>}
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}

export function HeadlessMultiSelect({ value, onChange, options, disabled, error, 'aria-label': ariaLabel }: BaseProps & {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <Listbox value={value} onChange={onChange} disabled={disabled} multiple>
      <ListboxButton aria-label={ariaLabel} className={buttonClass(error)}>
        <span className="truncate">{value.length ? `${value.length} selected` : 'Select categories'}</span><span aria-hidden="true">⌄</span>
      </ListboxButton>
      <ListboxOptions anchor="bottom start" className="z-50 max-h-72 w-[var(--button-width)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg [--anchor-gap:4px]">
        {options.map((option) => (
          <ListboxOption key={option.value} value={option.value} className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 text-sm text-primaryText data-focus:bg-slate-100 data-selected:bg-accent-muted">
            <span aria-hidden="true" className="w-4 text-accent">{value.includes(option.value) ? '✓' : ''}</span>
            <span className="truncate">{option.label}</span>
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}
