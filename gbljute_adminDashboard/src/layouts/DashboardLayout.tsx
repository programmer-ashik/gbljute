import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopNavbar } from '@/components/layout/TopNavbar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { Icon } from '@/components/ui/Icon';
import { getRouteMeta } from '@/config/navigation';
import { PageGate } from '@/components/auth/PageGate';

const COLLAPSE_KEY = 'gbljute_admin_sidebar_collapsed';

export function DashboardLayout() {
  const { pathname } = useLocation();
  const route = getRouteMeta(pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');

  const toggleCollapsed = () =>
    setCollapsed((previous) => {
      localStorage.setItem(COLLAPSE_KEY, previous ? '0' : '1');
      return !previous;
    });

  // Browser tab title follows the page.
  useEffect(() => {
    document.title = `${route.title} · GBL Jute Admin`;
  }, [route.title]);

  // Close the drawer on navigation; move to top of the new page.
  useEffect(() => {
    setMobileOpen(false);
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [pathname]);

  // Ctrl/⌘ + K opens the page search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app-shell flex h-dvh overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-surface-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-heading focus:shadow-popover"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <div className={`hidden shrink-0 lg:flex ${collapsed ? 'lg:w-[4.5rem]' : 'lg:w-64'}`}>
        <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </div>

      {/* Mobile drawer: focus is trapped, Escape and backdrop close it */}
      <Dialog open={mobileOpen} onClose={setMobileOpen} className="relative z-50 lg:hidden">
        <DialogBackdrop transition className="fixed inset-0 bg-ink/50 transition-opacity duration-200 data-closed:opacity-0" />
        <div className="fixed inset-0 flex">
          <DialogPanel
            transition
            className="relative flex h-full w-64 max-w-[85vw] transition duration-200 ease-out data-closed:-translate-x-full"
          >
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute -right-12 top-3 flex h-9 w-9 items-center justify-center rounded-lg bg-surface-card/10 text-white hover:bg-surface-card/20"
              aria-label="Close menu"
            >
              <Icon name="x" size={20} />
            </button>
          </DialogPanel>
        </div>
      </Dialog>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopNavbar route={route} onOpenMobileNav={() => setMobileOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <main id="main-content" tabIndex={-1} className="app-main min-h-0 overscroll-contain outline-none">
          <div className="mx-auto w-full max-w-[1440px]">
            <PageGate>
              <Outlet />
            </PageGate>
          </div>
        </main>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
