import type { ReactNode } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle, Description } from '@headlessui/react';
import { IconButton } from './Button';

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons next to the close button. */
  actions?: ReactNode;
  /** Badges or other details under the title. */
  meta?: ReactNode;
  children: ReactNode;
  size?: 'md' | 'lg';
}

/**
 * Right-hand panel for record details (orders, customers).
 * Focus is kept inside, Escape and backdrop close it, focus returns on close.
 */
export function SlideOver({ open, onClose, title, description, actions, meta, children, size = 'lg' }: SlideOverProps) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-ink/40 transition-opacity duration-200 data-closed:opacity-0" />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel
          transition
          className={`flex h-full w-full flex-col bg-muted shadow-dialog transition duration-200 ease-out data-closed:translate-x-full ${
            size === 'md' ? 'max-w-xl' : 'max-w-3xl'
          }`}
        >
          <header className="shrink-0 border-b border-border-default bg-surface-card px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <DialogTitle className="truncate font-display text-xl font-semibold text-heading">{title}</DialogTitle>
                {description && <Description className="mt-0.5 truncate text-sm text-secondary-text">{description}</Description>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {actions}
                <IconButton icon="x" label="Close panel" onClick={onClose} />
              </div>
            </div>
            {meta && <div className="mt-3 flex flex-wrap gap-1.5">{meta}</div>}
          </header>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">{children}</div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}

/** Card-style section used inside a SlideOver. */
export function PanelSection({
  title,
  note,
  action,
  children,
}: {
  title: string;
  note?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="surface-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-heading">{title}</h3>
        {note && <p className="text-xs text-muted-text">{note}</p>}
        {action}
      </div>
      {children}
    </section>
  );
}
