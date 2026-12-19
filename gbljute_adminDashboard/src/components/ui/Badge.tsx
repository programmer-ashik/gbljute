import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type BadgeTone = 'neutral' | 'brand' | 'jute' | 'success' | 'warning' | 'danger' | 'info';

const toneClass: Record<BadgeTone, string> = {
  neutral: 'bg-surface-foreground text-secondary-text ring-border-default',
  brand: 'bg-accent-muted text-accent ring-primary-200',
  jute: 'bg-[var(--accent-secondary-muted)] text-jute-dark ring-jute/40',
  success: 'bg-success-muted text-success ring-success/20',
  warning: 'bg-warning-muted text-warning ring-warning/20',
  danger: 'bg-error-muted text-error ring-error/20',
  info: 'bg-info-muted text-info ring-info/20',
};

const dotClass: Record<BadgeTone, string> = {
  neutral: 'bg-muted-text',
  brand: 'bg-accent',
  jute: 'bg-jute',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-error',
  info: 'bg-info',
};

interface BadgeProps {
  tone?: BadgeTone;
  /** Small coloured dot before the text (good for statuses). */
  dot?: boolean;
  icon?: IconName;
  className?: string;
  children: ReactNode;
}

/** Status / label pill. Colour is never the only signal: always pass text. */
export function Badge({ tone = 'neutral', dot, icon, className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${toneClass[tone]} ${className}`}
    >
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass[tone]}`} />}
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

/**
 * Maps the status words used across orders, quotations and products to a tone,
 * so the same status always looks the same on every page.
 */
export function statusTone(status: string | undefined | null): BadgeTone {
  switch ((status ?? '').toLowerCase().replace(/[\s_-]+/g, '')) {
    case 'active':
    case 'paid':
    case 'accepted':
    case 'approved':
    case 'delivered':
    case 'completed':
    case 'published':
    case 'order':
      return 'success';
    case 'pending':
    case 'new':
    case 'inreview':
    case 'negotiating':
    case 'processing':
    case 'sample':
    case 'draft':
      return 'warning';
    case 'quoted':
    case 'shipped':
    case 'sent':
      return 'info';
    case 'cancelled':
    case 'canceled':
    case 'rejected':
    case 'declined':
    case 'failed':
    case 'refunded':
    case 'expired':
      return 'danger';
    default:
      return 'neutral';
  }
}

/** Badge whose colour follows the status text. */
export function StatusBadge({ status, className }: { status: string | undefined | null; className?: string }) {
  const label = (status ?? 'unknown').replace(/[_-]+/g, ' ');
  return (
    <Badge tone={statusTone(status)} dot className={`capitalize ${className ?? ''}`}>
      {label}
    </Badge>
  );
}
