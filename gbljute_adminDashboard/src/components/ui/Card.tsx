import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  /** Remove inner padding, e.g. when the card wraps a table. */
  flush?: boolean;
}

export function Card({ as: Tag = 'section', flush, className = '', children, ...rest }: CardProps) {
  return (
    <Tag className={`surface-card ${flush ? 'overflow-hidden' : ''} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or links shown on the right. */
  actions?: ReactNode;
  className?: string;
  /** Heading level for the title; defaults to h3. */
  headingLevel?: 2 | 3 | 4;
}

export function CardHeader({ title, description, actions, className = '', headingLevel = 3 }: CardHeaderProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-border-default px-5 py-4 ${className}`}
    >
      <div className="min-w-0">
        <Heading className="text-base font-semibold text-heading">{title}</Heading>
        {description && <p className="mt-0.5 text-sm text-secondary-text">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function CardFooter({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-end gap-2 border-t border-border-default bg-muted/60 px-5 py-3 ${className}`}
    >
      {children}
    </div>
  );
}
