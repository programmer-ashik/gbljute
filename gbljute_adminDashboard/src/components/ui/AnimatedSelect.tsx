import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

export interface AnimatedSelectOption {
  value: string;
  label: string;
  description?: string;
}

interface AnimatedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AnimatedSelectOption[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
}

export function AnimatedSelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  error,
  disabled,
  'aria-label': ariaLabel,
}: AnimatedSelectProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(
    null,
  );

  const selected = options.find((option) => option.value === value);

  const updateCoords = () => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    // The list may be wider than a narrow button, but never wider than the screen.
    const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const estimatedHeight = Math.min(options.length * 44 + 8, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();
    const closeOnOutsideScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', closeOnOutsideScroll, true);
    window.addEventListener('resize', closeOnOutsideScroll);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', closeOnOutsideScroll, true);
      window.removeEventListener('resize', closeOnOutsideScroll);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, options.length]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm outline-none transition focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 ${
          error ? 'border-red-300 focus:border-red-500' : 'border-slate-300 focus:border-primary-500'
        }`}
      >
        <span className={selected ? 'truncate text-primaryText' : 'truncate text-mutedText'}>
          {selected?.label || placeholder}
        </span>
        <motion.svg
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18 }}
          className="h-4 w-4 shrink-0 text-mutedText"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </motion.svg>
      </button>

      {createPortal(
        <AnimatePresence>
          {open && coords && (
            <motion.div
              ref={menuRef}
              id={listId}
              role="listbox"
              initial={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                left: coords.left,
                width: coords.width,
                zIndex: 10000,
              }}
              className="max-h-[280px] overflow-y-auto rounded-md border border-borderDefault bg-surface-card py-1 shadow-md"
            >
              {options.map((option, index) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={`${option.value}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    className={`block w-full px-3 py-2 text-left text-sm ${
                      isSelected
                        ? 'bg-accent-muted text-accent'
                        : 'text-primaryText hover:bg-surface-foreground'
                    }`}
                  >
                    <span className="block break-words">{option.label}</span>
                    {option.description && (
                      <span className="mt-0.5 block text-xs text-mutedText">{option.description}</span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
