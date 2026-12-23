'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppSelector } from '@/store';
import { t } from '@/i18n/dictionary';
import { orderText } from '@/i18n/orders';

/** Switches between the buyer's quotations and orders. */
export function AccountTabs() {
  const language = useAppSelector((state) => state.locale.language);
  const pathname = usePathname() ?? '';
  const tabs = [
    { href: '/account/quotations', label: t(language).account.quotations },
    { href: '/account/orders', label: orderText(language).title },
  ];
  return (
    <nav aria-label={orderText(language).tabsLabel} className="mb-8 flex gap-6 border-b border-line">
      {tabs.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px border-b-2 pb-3 text-xs font-semibold uppercase tracking-[0.16em] ${active ? 'border-forest text-ink' : 'border-transparent text-ink-muted hover:text-ink'}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
