import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

export interface Breadcrumb {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Primary and secondary actions, right-aligned on wide screens. */
  actions?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Small label above the title, e.g. the section name. */
  eyebrow?: ReactNode;
  className?: string;
}

/** The one heading at the top of every admin page (renders the page's h1). */
export function PageHeader({ title, description, actions, breadcrumbs, eyebrow, className = '' }: PageHeaderProps) {
  return (
    <header className={`mb-6 space-y-3 ${className}`}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-secondary-text">
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {crumb.to && !last ? (
                    <Link to={crumb.to} className="rounded hover:text-heading hover:underline">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? 'page' : undefined} className={last ? 'text-heading' : ''}>
                      {crumb.label}
                    </span>
                  )}
                  {!last && <Icon name="chevronRight" size={14} className="text-muted-text" />}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="text-eyebrow mb-1">{eyebrow}</p>}
          <h1 className="text-page-title">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-secondary-text">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
