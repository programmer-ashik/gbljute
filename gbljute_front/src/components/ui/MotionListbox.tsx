'use client';

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { motion } from 'framer-motion';

export type MotionListboxOption = {
  value: string;
  label: string;
};

const ease = [0.22, 1, 0.36, 1] as const;

export function MotionListbox({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
}: {
  value: string;
  options: MotionListboxOption[];
  onChange: (value: string) => void;
  'aria-label'?: string;
}) {
  const selected = options.find((item) => item.value === value) ?? options[0];

  return (
    <Listbox value={value} onChange={onChange}>
      {({ open }) => (
        <div className="relative min-w-[7.5rem]">
          <ListboxButton
            aria-label={ariaLabel}
            className="flex w-full items-center justify-between gap-2 border border-line bg-canvas px-2 py-1 text-left text-sm outline-none data-focus:border-ink"
          >
            <span>{selected?.label}</span>
            <motion.span
              aria-hidden
              animate={{ rotate: open ? 180 : 0 }}
              transition={{ duration: 0.2, ease }}
              className="text-[10px] text-ink-muted"
            >
              ⌄
            </motion.span>
          </ListboxButton>
          <ListboxOptions
            anchor="bottom start"
            transition
            className="z-50 max-h-[min(20rem,calc(100dvh-8rem))] w-[var(--button-width)] origin-top overflow-y-auto border border-line bg-canvas py-1 shadow-sm outline-none transition duration-150 ease-out data-closed:scale-95 data-closed:opacity-0"
          >
            {options.map((item) => (
              <ListboxOption
                key={item.value}
                value={item.value}
                className="cursor-pointer px-3 py-2 text-sm text-ink-muted data-focus:bg-sand data-focus:text-ink data-selected:text-ink"
              >
                {item.label}
              </ListboxOption>
            ))}
          </ListboxOptions>
        </div>
      )}
    </Listbox>
  );
}
