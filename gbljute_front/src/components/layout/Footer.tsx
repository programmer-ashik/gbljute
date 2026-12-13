'use client';

import Link from 'next/link';
import { useAppDispatch, useAppSelector } from '@/store';
import { openPreferences } from '@/store';
import { useGetCmsContentQuery } from '@/services/api';
import { CmsLink } from '@/components/cms/CmsLink';
import { t } from '@/i18n/dictionary';
import { resolveContact, resolveNav } from '@/utils/cms';
import type { CmsPublicContent } from '@/types';
import { safeImageSrc, useImageFallback } from '@/utils/image';

export function Footer({ initialCms }: { initialCms?: CmsPublicContent | null }) {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetCmsContentQuery({ lang: language });
  const cms = data?.data ?? initialCms ?? null;
  const contact = resolveContact(cms?.contact, language, copy);
  const nav = resolveNav(cms, copy);
  const shopLinks = nav.filter((item) => item.href !== '/');

  return (
    <footer className="mt-auto border-t border-line bg-ink text-canvas">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div>
          {cms?.logo?.url ? (
            <img
              src={safeImageSrc(cms.logo.url)}
              onError={useImageFallback}
              alt={cms.logo.alt || copy.brand}
              className="h-10 w-auto max-w-[180px] object-contain brightness-0 invert"
            />
          ) : (
            <p className="font-display text-lg">{copy.brand}</p>
          )}
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-sand">{copy.tagline}</p>
        </div>
        <div className="text-sm text-sand">
          <p className="text-xs uppercase tracking-[0.18em] text-jute">{copy.footer.shop}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Link href="/catalogue">{language === "es" ? "Catálogo mayorista" : "Wholesale catalogue"}</Link>
            {shopLinks.map((item) => (
              <CmsLink key={item.href} href={item.href} openInNewTab={item.openInNewTab}>
                {item.label}
              </CmsLink>
            ))}
            <Link href="/privacy">{copy.footer.privacy}</Link>
          </div>
        </div>
        <div className="text-sm text-sand">
          <p className="text-xs uppercase tracking-[0.18em] text-jute">{copy.contact.callUs}</p>
          <div className="mt-4 flex flex-col gap-2">
            {contact.phones.map((phone) => (
              <CmsLink key={`${phone.number}-${phone.label}`} href={phone.href}>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-jute">
                  {phone.label}
                </span>
                {phone.number}
              </CmsLink>
            ))}
            {contact.emails.map((email) => (
              <CmsLink key={email.address} href={`mailto:${email.address}`}>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-jute">
                  {email.label || copy.contact.email}
                </span>
                {email.address}
              </CmsLink>
            ))}
          </div>
        </div>
        <div className="text-sm text-sand">
          <p className="text-xs uppercase tracking-[0.18em] text-jute">{copy.footer.contact}</p>
          <div className="mt-4 flex flex-col gap-4">
            {contact.addresses.map((address) => (
              <div key={address.title}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-jute">{address.title}</p>
                <p className="mt-1 whitespace-pre-line leading-6">{address.lines}</p>
              </div>
            ))}
            <button
              type="button"
              className="text-left"
              onClick={() => dispatch(openPreferences())}
            >
              {copy.footer.cookies}
            </button>
            <Link href="/privacy">{copy.footer.shipping}</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 px-6 py-4 text-center text-xs text-sand/70">
        © {new Date().getFullYear()} {copy.brand}. {copy.footer.rights}
      </div>
    </footer>
  );
}
