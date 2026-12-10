'use client';

import { useAppSelector } from '@/store';
import { useGetCmsContentQuery } from '@/services/api';
import { CmsLink } from '@/components/cms/CmsLink';
import { t } from '@/i18n/dictionary';
import { resolveContact } from '@/utils/cms';
import type { CmsContact } from '@/types';

export function ContactPage({ contact }: { contact?: CmsContact | null }) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetCmsContentQuery({ lang: language });
  const details = resolveContact(data?.data?.contact ?? contact ?? undefined, language, copy);

  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">{copy.nav.contact}</p>
      <h1 className="mt-3 font-display text-4xl font-semibold">{copy.contact.title}</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted">{copy.contact.intro}</p>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <div className="border border-line px-6 py-7">
          <p className="text-xs uppercase tracking-[0.18em] text-sage-dark">{copy.contact.callUs}</p>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {details.phones.map((phone) => (
              <CmsLink key={`${phone.number}-${phone.label}`} href={phone.href} className="hover:text-ink">
                <span className="block text-xs uppercase tracking-[0.14em] text-ink-muted">
                  {phone.label}
                </span>
                <span className="mt-1 block font-display text-lg">{phone.number}</span>
              </CmsLink>
            ))}
          </div>
        </div>

        <div className="border border-line px-6 py-7">
          <p className="text-xs uppercase tracking-[0.18em] text-sage-dark">{copy.contact.email}</p>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {details.emails.map((email) => (
              <CmsLink key={email.address} href={`mailto:${email.address}`} className="hover:text-ink">
                <span className="block text-xs uppercase tracking-[0.14em] text-ink-muted">
                  {email.label}
                </span>
                <span className="mt-1 block font-display text-lg">{email.address}</span>
              </CmsLink>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {details.addresses.map((address) => (
          <article key={address.title} className="border border-line px-6 py-7">
            <h2 className="font-display text-xl font-semibold">{address.title}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-ink-muted">{address.lines}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
