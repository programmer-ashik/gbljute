import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import { Icon } from '@/components/ui/Icon';
import { allNavItems } from '@/config/navigation';
import { usePermissions } from '@/hooks/usePermissions';

type Item = (typeof allNavItems)[number];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

/** "Jump to page" search (Ctrl/⌘ K). Searches the menu, not records. */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { can } = usePermissions();

  const results = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const allowed = allNavItems.filter((item) => !item.area || can(item.area));
    if (words.length === 0) return allowed;
    return allowed.filter((item) => {
      const haystack = `${item.label} ${item.group} ${item.keywords ?? ''}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [query, can]);

  const close = () => {
    onClose();
    setQuery('');
  };

  const go = (item: Item | null) => {
    if (!item) return;
    navigate(item.to);
    close();
  };

  return (
    <Dialog open={open} onClose={close} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-ink/40 transition-opacity duration-150 data-closed:opacity-0" />
      <div className="fixed inset-0 flex items-start justify-center p-4 pt-[12vh]">
        <DialogPanel
          transition
          className="w-full max-w-xl overflow-hidden rounded-xl border border-border-default bg-surface-card shadow-dialog transition duration-150 data-closed:scale-[0.98] data-closed:opacity-0"
        >
          <DialogTitle className="sr-only">Jump to a page</DialogTitle>
          <Combobox<Item | null> onChange={go} immediate>
            <div className="flex items-center gap-3 border-b border-border-default px-4">
              <Icon name="search" size={18} className="text-muted-text" />
              <ComboboxInput
                autoFocus
                aria-label="Search pages"
                placeholder="Jump to a page…"
                className="h-12 w-full bg-transparent text-sm text-heading outline-none placeholder:text-muted-text"
                onChange={(event) => setQuery(event.target.value)}
                displayValue={() => query}
              />
              <kbd className="hidden rounded border border-border-default px-1.5 py-0.5 text-[11px] text-muted-text sm:block">Esc</kbd>
            </div>
            {results.length > 0 ? (
              <ComboboxOptions static className="max-h-[50vh] overflow-y-auto p-2">
                {results.map((item) => (
                  <ComboboxOption
                    key={item.to}
                    value={item}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-primary-text data-focus:bg-accent-muted data-focus:text-heading"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border-default bg-surface-card text-secondary-text">
                      <Icon name={item.icon} size={16} />
                    </span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <span className="text-xs text-muted-text">{item.group}</span>
                  </ComboboxOption>
                ))}
              </ComboboxOptions>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-secondary-text">
                No page matches “{query}”.
              </p>
            )}
          </Combobox>
          <div className="flex items-center gap-4 border-t border-border-default bg-muted/60 px-4 py-2 text-xs text-muted-text">
            <span><kbd className="font-sans">↑ ↓</kbd> to move</span>
            <span><kbd className="font-sans">Enter</kbd> to open</span>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
