import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

export interface ActionDropdownItem {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'danger' | 'success';
  hidden?: boolean;
}

interface ActionDropdownProps {
  items: ActionDropdownItem[];
  disabled?: boolean;
  label?: string;
}

export function ActionDropdown({ items, disabled, label = 'Actions' }: ActionDropdownProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);

  const visibleItems = items.filter((item) => !item.hidden);

  const updateCoords = () => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = Math.min(visibleItems.length * 40 + 8, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();
    const close = () => setOpen(false);
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, visibleItems.length]);

  const variantClass = (variant: ActionDropdownItem['variant']) => {
    switch (variant) {
      case 'danger':
        return 'text-error hover:bg-red-50';
      case 'success':
        return 'text-success hover:bg-green-50';
      default:
        return 'text-primaryText hover:bg-surface-foreground';
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled || visibleItems.length === 0}
        onClick={() => setOpen((prev) => !prev)}
        className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 disabled:opacity-50"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
      >
        {label}
        <motion.svg
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18 }}
          className="h-4 w-4"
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
              id={menuId}
              role="menu"
              initial={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                left: coords.left,
                width: 176,
                zIndex: 10000,
              }}
              className="rounded-md border border-borderDefault bg-surface-card py-1 shadow-md"
            >
              {visibleItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  className={`block w-full px-4 py-2 text-left text-sm ${variantClass(item.variant)}`}
                >
                  {item.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
