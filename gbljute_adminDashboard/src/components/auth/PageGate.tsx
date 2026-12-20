import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { allNavItems, getRouteMeta } from '@/config/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { Alert, EmptyState, buttonClass } from '@/components/ui';
import type { PermissionArea } from '@/types';
import { ReadOnlyContext } from './ReadOnly';

const AREA_LABEL: Record<PermissionArea, string> = {
  dashboard: 'the overview',
  products: 'products and the catalogue',
  orders: 'orders and carts',
  quotations: 'quotations',
  suppliers: 'factories and price requests',
  customers: 'customers',
  reviews: 'reviews',
  content: 'website content',
  settings: 'settings',
  staff: 'staff and roles',
};

/** Pages that only make sense for people who can change things. */
const EDIT_ONLY: Array<{ pattern: RegExp; area: PermissionArea }> = [
  { pattern: /^\/products\/new$/, area: 'products' },
  { pattern: /^\/products\/[^/]+\/edit$/, area: 'products' },
  { pattern: /^\/price-requests\/new$/, area: 'suppliers' },
];

/**
 * Shows a page only when the account's role allows it, and says so when the role
 * only allows looking. The server enforces the same rules on every request.
 */
export function PageGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { can, canEdit } = usePermissions();
  const path = pathname.replace(/\/+$/, '') || '/';
  const area = getRouteMeta(path).item?.area;

  if (path === '/' && !can('dashboard')) {
    // No overview for this role: open the first page it may use.
    const first = allNavItems.find((item) => item.to !== '/' && (!item.area || can(item.area)));
    return <Navigate to={first?.to ?? '/settings'} replace />;
  }

  const editOnly = EDIT_ONLY.find((entry) => entry.pattern.test(path));
  if ((area && !can(area)) || (editOnly && !canEdit(editOnly.area))) {
    const blocked = editOnly?.area ?? area!;
    return (
      <EmptyState
        icon="lock"
        title="Your role does not include this page"
        description={`You need access to ${AREA_LABEL[blocked]}${editOnly ? ' with permission to edit' : ''}. Ask an administrator if you need it.`}
        action={<Link to="/" className={buttonClass('secondary')}>Go to start page</Link>}
      />
    );
  }

  const viewOnly = area && area !== 'dashboard' && !canEdit(area);
  return (
    <>
      {viewOnly && (
        <div className="mb-4">
          <Alert tone="info" title="View only">
            Your role lets you look at {AREA_LABEL[area]} but not change it. Buttons for changes are hidden.
          </Alert>
        </div>
      )}
      <ReadOnlyContext.Provider value={Boolean(viewOnly)}>{children}</ReadOnlyContext.Provider>
    </>
  );
}
