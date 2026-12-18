import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  /** Usually one primary button, e.g. "Add product". */
  action?: ReactNode;
  className?: string;
  /** Smaller version for use inside cards and table cells. */
  compact?: boolean;
}

export function EmptyState({ icon = 'inbox', title, description, action, className = '', compact }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-14'} ${className}`}
    >
      <span
        className={`flex items-center justify-center rounded-full bg-surface-foreground text-secondary-text ${compact ? 'h-10 w-10' : 'h-12 w-12'}`}
      >
        <Icon name={icon} size={compact ? 18 : 22} />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="font-semibold text-heading">{title}</p>
        {description && <p className="text-sm text-secondary-text">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
