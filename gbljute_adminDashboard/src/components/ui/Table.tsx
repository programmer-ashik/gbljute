import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { EmptyState } from './EmptyState';
import type { IconName } from './Icon';

/**
 * Card-framed table that scrolls sideways on small screens instead of
 * breaking the layout. Give `label` so screen readers can name the table region.
 */
export function TableContainer({
  label,
  toolbar,
  footer,
  children,
  className = '',
}: {
  label: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`surface-table ${className}`}>
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border-default px-4 py-3">{toolbar}</div>
      )}
      <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto focus-visible:outline-offset-[-2px]">
        {children}
      </div>
      {footer && <div className="border-t border-border-default px-4 py-3">{footer}</div>}
    </div>
  );
}

export function Table({ className = '', children, ...rest }: HTMLAttributes<HTMLTableElement>) {
  return (
    <table className={`table-base ${className}`} {...rest}>
      {children}
    </table>
  );
}

export function Th({
  className = '',
  align = 'left',
  children,
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center' }) {
  return (
    <th scope="col" className={`${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : ''} ${className}`} {...rest}>
      {children}
    </th>
  );
}

export function Td({
  className = '',
  align = 'left',
  children,
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center' }) {
  return (
    <td className={`${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : ''} ${className}`} {...rest}>
      {children}
    </td>
  );
}

/** Full-width row for "nothing found". `colSpan` must equal the column count. */
export function TableEmpty({
  colSpan,
  title,
  description,
  icon,
  action,
}: {
  colSpan: number;
  title: string;
  description?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="!p-0 hover:!bg-transparent">
        <EmptyState compact icon={icon} title={title} description={description} action={action} />
      </td>
    </tr>
  );
}
