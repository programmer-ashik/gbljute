'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export type FilterListboxOption = {
  value: string;
  label: string;
};

const ease = [0.22, 1, 0.36, 1] as const;

export function FilterListbox({
  label,
  value,
  options,
  onChange,
  disabled,
  surfaceClassName = 'bg-canvas',
  borderClassName = 'border-line',
  accentClassName = 'bg-jute',
}: {
  label: string;
  value: string;
  options: FilterListboxOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  surfaceClassName?: string;
  borderClassName?: string;
  accentClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((item) => item.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div ref={rootRef} className={`border-b ${borderClassName} ${surfaceClassName}`}>
      <p className="text-xs uppercase tracking-[0.16em] text-ink-muted">{label}</p>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        onClick={() => setOpen((current) => !current)}
        className={`flex w-full items-center justify-between gap-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-40 ${surfaceClassName}`}
      >
        <span className={`text-sm ${value ? 'text-ink' : 'text-ink-muted'}`}>
          {selected?.label}
        </span>
        <motion.span
          aria-hidden
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.22, ease }}
          className="text-[10px] tracking-[0.2em] text-ink-muted"
        >
          ⌄
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && !disabled ? (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease }}
            className={`overflow-hidden pb-3 ${surfaceClassName}`}
          >
            {options.map((item) => {
              const active = item.value === value;
              return (
                <li key={item.value || 'all'} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    className={`block w-full py-2.5 text-left text-xs uppercase tracking-[0.16em] transition-colors duration-200 ${
                      active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <span
                        className={`h-px w-3 transition-colors duration-200 ${
                          active ? accentClassName : 'bg-transparent'
                        }`}
                      />
                      {item.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
