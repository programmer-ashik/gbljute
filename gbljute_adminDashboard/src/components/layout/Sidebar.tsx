import { NavLink } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { navGroups, publicSiteUrl } from '@/config/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  collapsed: boolean;
  /** Called after a link is chosen (closes the mobile drawer). */
  onNavigate?: () => void;
  /** Desktop only: shows the collapse button in the footer. */
  onToggleCollapse?: () => void;
}

export function Sidebar({ collapsed, onNavigate, onToggleCollapse }: SidebarProps) {
  // Only the areas this account's role allows (the server enforces the same rules).
  const { can } = usePermissions();
  const visibleGroups = navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.area || can(item.area)) }))
    .filter((group) => group.items.length > 0);
  return (
    <aside
      className={`flex h-full min-h-0 flex-col bg-sidebar text-sidebar-text transition-[width] duration-200 ${collapsed ? 'w-[4.5rem]' : 'w-64'}`}
    >
      {/* Brand */}
      <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-white/10 ${collapsed ? 'justify-center px-2' : 'px-5'}`}>
        <BrandMark size={32} className="ring-1 ring-white/10 rounded-[7px]" />
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="font-display text-[15px] font-semibold text-white">GBL Jute</p>
            <p className="text-xs text-sidebar-text/80">Admin</p>
          </div>
        )}
      </div>

      {/* Menu */}
      <nav aria-label="Main" className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        <ul className="space-y-5">
          {visibleGroups.map((group, groupIndex) => (
            <li key={group.label}>
              {collapsed ? (
                groupIndex > 0 && <div aria-hidden="true" className="mx-3 mb-3 border-t border-white/10" />
              ) : (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-sidebar-text/60">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5" aria-label={collapsed ? group.label : undefined}>
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        [
                          'group relative flex items-center gap-3 rounded-lg text-sm font-medium transition-colors',
                          'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-jute',
                          collapsed ? 'h-10 justify-center' : 'h-9 px-3',
                          isActive
                            ? 'bg-sidebar-active text-white'
                            : 'text-sidebar-text hover:bg-sidebar-hover hover:text-white',
                        ].join(' ')
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-jute"
                            />
                          )}
                          <Icon
                            name={item.icon}
                            size={18}
                            className={isActive ? 'text-jute' : 'text-sidebar-text/80 group-hover:text-white'}
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <div className="shrink-0 space-y-0.5 border-t border-white/10 p-3">
        {publicSiteUrl && (
          <a
            href={publicSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? 'View website (opens in a new tab)' : undefined}
            className={`flex items-center gap-3 rounded-lg text-sm font-medium text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-jute ${collapsed ? 'h-10 justify-center' : 'h-9 px-3'}`}
          >
            <Icon name="externalLink" size={18} />
            {collapsed ? <span className="sr-only">View website (opens in a new tab)</span> : (
              <span>
                View website<span className="sr-only"> (opens in a new tab)</span>
              </span>
            )}
          </a>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg text-sm font-medium text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-jute ${collapsed ? 'h-10 justify-center' : 'h-9 px-3'}`}
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={18} />
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
