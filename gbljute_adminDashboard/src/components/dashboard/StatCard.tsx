import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: ReactNode;
  /** Only pass a trend that comes from real data. */
  trend?: string;
  icon?: IconName;
}

export function StatCard({ title, value, subtitle, trend, icon }: StatCardProps) {
  return (
    <div className="surface-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-secondary-text">{title}</p>
        {icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-muted text-accent">
            <Icon name={icon} size={18} />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight text-heading">{value}</p>
      {subtitle && <p className="mt-1 text-sm text-secondary-text">{subtitle}</p>}
      {trend && <p className="mt-2 text-xs font-medium text-success">{trend}</p>}
    </div>
  );
}
