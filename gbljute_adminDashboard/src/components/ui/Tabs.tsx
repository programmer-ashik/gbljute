import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: ReactNode;
  /** Shows a red dot: a field on this tab needs attention. */
  error?: boolean;
  /** Small count after the label, e.g. number of images. */
  count?: number;
}

interface TabsProps<T extends string> {
  tabs: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Accessible name for the tab list. */
  label: string;
  /** Stick the tab bar to the top of the scrolling page (.app-main, which has 1rem / 2rem padding). Default true. */
  sticky?: boolean;
  /** Wrap tabs onto a second line instead of scrolling sideways (for narrow columns). */
  wrap?: boolean;
  className?: string;
}

/**
 * Tab bar for long admin forms. Pair it with <TabPanel>: panels stay mounted
 * (only hidden), so form fields on other tabs keep their values and validation.
 */
export function Tabs<T extends string>({ tabs, value, onChange, label, sticky = true, wrap = false, className = '' }: TabsProps<T>) {
  const baseId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // .app-main has 1rem (2rem from lg) padding, and a sticky bar stops inside it. Once the
  // bar is pinned, fill that strip above it so the page does not show through.
  useEffect(() => {
    const node = sentinel.current;
    const root = document.getElementById('main-content');
    if (!sticky || !node || !root) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) + 40)),
      { root, threshold: 0, rootMargin: `-${parseFloat(getComputedStyle(root).paddingTop) || 0}px 0px 0px 0px` },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [sticky]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === value);
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const tab = tabs[next];
    if (!tab) return;
    onChange(tab.id);
    refs.current[next]?.focus();
  };

  return (
    <>
    {sticky && <div ref={sentinel} aria-hidden className="h-0" />}
    <div
      className={`${
        sticky
          ? `sticky top-0 z-20 bg-muted ${
              stuck
                ? 'shadow-[0_6px_12px_-10px_rgba(26,26,26,0.35)] before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-muted before:content-[""] lg:before:h-8'
                : ''
            }`
          : ''
      } -mx-1 mb-6 border-b border-border-default px-1 ${className}`}
    >
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`flex gap-x-1 ${wrap ? 'flex-wrap' : 'sidebar-scroll overflow-x-auto'}`}
      >
        {tabs.map((tab, index) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-${tab.id}-tab`}
              aria-selected={active}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={`relative -mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-3 text-sm transition-colors ${
                active
                  ? 'border-forest font-semibold text-heading'
                  : 'border-transparent text-secondary-text hover:border-border-default hover:text-heading'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="rounded-full bg-sand px-1.5 py-px text-[11px] font-medium text-ink-muted">{tab.count}</span>
              )}
              {tab.error && (
                <span className="h-2 w-2 rounded-full bg-red-600" aria-label="has errors" role="img" />
              )}
            </button>
          );
        })}
      </div>
    </div>
    </>
  );
}

/** Content of one tab. Stays mounted while hidden so form state is kept. */
export function TabPanel({ id, active, children, className = '' }: { id: string; active: boolean; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={`tabpanel-${id}`} hidden={!active} className={active ? className : undefined}>
      {children}
    </div>
  );
}
