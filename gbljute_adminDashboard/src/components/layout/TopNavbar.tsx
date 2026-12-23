import { Link, useNavigate } from 'react-router-dom';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useAppDispatch, useAppSelector, logout } from '@/store';
import { useLogoutMutation } from '@/services/api';
import { Icon } from '@/components/ui/Icon';
import { publicSiteUrl, type RouteMeta } from '@/config/navigation';

interface TopNavbarProps {
  /** Opens the drawer on small screens. */
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
  route: RouteMeta;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const initials = (name?: string, email?: string) => {
  const source = (name || email || 'A').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'A') + (parts[1]?.[0] ?? '')).toUpperCase();
};

export function TopNavbar({ onOpenMobileNav, onOpenSearch, route }: TopNavbarProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const [logoutRequest] = useLogoutMutation();

  const handleLogout = async () => {
    try {
      await logoutRequest().unwrap();
    } catch {
      // Clear the local session even if the server call fails.
    } finally {
      dispatch(logout());
      navigate('/login');
    }
  };

  const roleLabel = user?.role ? user.role.replace(/_/g, ' ') : 'admin';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border-default bg-surface-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-surface-card/85 lg:px-8">
      <button
        type="button"
        onClick={onOpenMobileNav}
        className="btn-ghost btn-icon -ml-1 lg:hidden"
        aria-label="Open menu"
      >
        <Icon name="menu" size={20} />
      </button>

      {/* Where am I */}
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          {route.crumbs.map((crumb, index) => {
            const last = index === route.crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`} className={`flex min-w-0 items-center gap-1.5 ${last ? '' : 'hidden sm:flex'}`}>
                {crumb.to && !last ? (
                  <Link to={crumb.to} className="truncate text-secondary-text hover:text-heading hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current={last ? 'page' : undefined}
                    className={`truncate ${last ? 'font-semibold text-heading' : 'text-secondary-text'}`}
                  >
                    {crumb.label}
                  </span>
                )}
                {!last && <Icon name="chevronRight" size={14} className="text-muted-text" />}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Search */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-border-default bg-muted px-3 text-sm text-muted-text transition-colors hover:border-border-strong hover:text-secondary-text md:flex"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
      >
        <Icon name="search" size={16} />
        <span className="flex-1 text-left">Jump to page…</span>
        <kbd className="rounded border border-border-default bg-surface-card px-1.5 py-0.5 font-sans text-[11px]">
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      <button type="button" onClick={onOpenSearch} className="btn-ghost btn-icon md:hidden" aria-label="Jump to page">
        <Icon name="search" size={20} />
      </button>

      {/* Account */}
      <Menu as="div" className="relative">
        <MenuButton className="flex items-center gap-2.5 rounded-lg p-1 pr-2 text-left transition-colors hover:bg-surface-foreground data-open:bg-surface-foreground">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-xs font-semibold text-white"
          >
            {initials(user?.name, user?.email)}
          </span>
          <span className="hidden min-w-0 leading-tight sm:block">
            <span className="block max-w-[10rem] truncate text-sm font-medium text-heading">{user?.name ?? 'Admin'}</span>
            <span className="block text-xs capitalize text-muted-text">{roleLabel}</span>
          </span>
          <Icon name="chevronDown" size={16} className="hidden text-muted-text sm:block" />
          <span className="sr-only">Account menu</span>
        </MenuButton>
        <MenuItems
          anchor={{ to: 'bottom end', gap: 6 }}
          transition
          className="z-40 w-64 origin-top-right rounded-xl border border-border-default bg-surface-card p-1.5 shadow-popover outline-none transition duration-100 data-closed:scale-95 data-closed:opacity-0"
        >
          <div className="border-b border-border-default px-3 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-semibold text-heading">{user?.name ?? 'Admin'}</p>
            {user?.email && <p className="truncate text-xs text-secondary-text">{user.email}</p>}
          </div>
          <div className="py-1">
            <MenuItem>
              <Link to="/settings" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-primary-text data-focus:bg-surface-foreground data-focus:text-heading">
                <Icon name="settings" size={16} /> Settings
              </Link>
            </MenuItem>
            {publicSiteUrl && (
              <MenuItem>
                <a
                  href={publicSiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-primary-text data-focus:bg-surface-foreground data-focus:text-heading"
                >
                  <Icon name="externalLink" size={16} /> View website
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </MenuItem>
            )}
          </div>
          <div className="border-t border-border-default pt-1">
            <MenuItem>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-error data-focus:bg-error-muted"
              >
                <Icon name="logout" size={16} /> Log out
              </button>
            </MenuItem>
          </div>
        </MenuItems>
      </Menu>
    </header>
  );
}
