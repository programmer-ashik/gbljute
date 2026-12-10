import Link from 'next/link';
import type { MouseEventHandler, ReactNode } from 'react';

export function CmsLink({
  href,
  openInNewTab,
  className,
  children,
  onClick,
  onMouseEnter,
}: {
  href?: string;
  openInNewTab?: boolean;
  className?: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  onMouseEnter?: MouseEventHandler<HTMLAnchorElement>;
}) {
  if (!href) {
    return <span className={className}>{children}</span>;
  }

  const isHttp = /^https?:\/\//i.test(href);
  const isSpecial = /^(tel:|mailto:)/i.test(href);
  if (isHttp || isSpecial || openInNewTab) {
    return (
      <a
        href={href}
        className={className}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        {...(isHttp || openInNewTab ? { target: '_blank', rel: 'noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className} onClick={onClick} onMouseEnter={onMouseEnter}>
      {children}
    </Link>
  );
}
