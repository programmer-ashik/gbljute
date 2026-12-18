import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const toneStyles: Record<AlertTone, { box: string; icon: IconName }> = {
  info: { box: 'border-info/25 bg-info-muted text-info', icon: 'info' },
  success: { box: 'border-success/25 bg-success-muted text-success', icon: 'checkCircle' },
  warning: { box: 'border-warning/25 bg-warning-muted text-warning', icon: 'alertTriangle' },
  danger: { box: 'border-error/25 bg-error-muted text-error', icon: 'alertCircle' },
};

interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** e.g. a "Try again" button. */
  action?: ReactNode;
  className?: string;
}

/** Inline message box. Danger alerts are announced to screen readers. */
export function Alert({ tone = 'info', title, children, action, className = '' }: AlertProps) {
  const styles = toneStyles[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${styles.box} ${className}`}
    >
      <Icon name={styles.icon} size={18} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-primary-text">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
