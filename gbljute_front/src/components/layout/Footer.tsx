"use client";

import Link from "next/link";
import { useAppDispatch, useAppSelector } from "@/store";
import { openPreferences } from "@/store";
import { useGetCmsContentQuery } from "@/services/api";
import { CmsLink } from "@/components/cms/CmsLink";
import { t } from "@/i18n/dictionary";
import { resolveContact } from "@/utils/cms";
import type { CmsPublicContent } from "@/types";

const socialPlatforms = [
  "instagram",
  "youtube",
  "facebook",
  "linkedin",
] as const;
const socialNames = {
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  linkedin: "LinkedIn",
};

export function Footer({
  initialCms,
}: {
  initialCms?: CmsPublicContent | null;
}) {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetCmsContentQuery({ lang: language });
  const cms = data?.data ?? initialCms ?? null;
  const contact = resolveContact(cms?.contact, language, copy);
  const isSpanish = language === "es";
  const social = new Map(
    (cms?.socialLinks ?? []).map((link) => [link.platform, link.url]),
  );
  const itemClass =
    "block rounded-sm py-2 text-sm text-neutral-950 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:text-sm";
  const tileClass =
    "flex items-center rounded-md bg-white px-3 py-2 text-[12px] leading-4 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-emerald-700";
  const tiles = [
    { href: "/contact", label: copy.footer.contact },
    { href: "/categories", label: copy.nav.shop },
    { href: "/catalogue", label: isSpanish ? "Catálogos" : "Catalogues" },
    { href: "/products", label: isSpanish ? "Productos" : "Products" },
    { href: "/wholesale", label: copy.nav.wholesale },
    { href: "/blog", label: copy.nav.blog },
  ];

  return (
    <footer
      className='mt-auto bg-[#f0f0f0] px-1.5 pb-4 pt-3 text-neutral-950 sm:px-4 lg:px-8 lg:pt-5'
      aria-label={isSpanish ? "Pie de página" : "Footer"}
    >
      <div className='mx-auto grid grid-cols-2 gap-1 lg:grid-cols-5'>
        <div className='col-span-2 grid auto-rows-min grid-cols-2 content-start gap-1 lg:col-span-1 lg:grid-cols-1'>
          {tiles.map((tile) => (
            <Link key={tile.href} href={tile.href} className={tileClass}>
              {tile.label}
            </Link>
          ))}
        </div>

        <section className='min-w-0 rounded-md bg-white px-3 py-4 sm:px-5'>
          <h2 className='mb-2 text-base font-normal text-neutral-500 sm:text-lg'>
            {isSpanish ? "Atención al cliente" : "Customer service"}
          </h2>
          <Link href='/contact' className={itemClass}>
            {copy.footer.contact}
          </Link>
          {contact.phones.map((phone) => (
            <CmsLink
              key={`${phone.number}-${phone.label}`}
              href={phone.href}
              className={itemClass}
            >
              {phone.label}:{" "}
              <span className='whitespace-nowrap'>{phone.number}</span>
            </CmsLink>
          ))}
          {contact.emails.map((email) => (
            <CmsLink
              key={email.address}
              href={`mailto:${email.address}`}
              className={`${itemClass} [overflow-wrap:anywhere]`}
            >
              {/* Prefer breaking before "@" on narrow screens */}
              {email.address.split("@").map((part, index) => (
                <span key={index}>
                  {index > 0 ? (
                    <>
                      <wbr />@
                    </>
                  ) : null}
                  {part}
                </span>
              ))}
            </CmsLink>
          ))}
        </section>

        <section className='min-w-0 rounded-md bg-white px-3 py-4 sm:px-5'>
          <h2 className='mb-2 text-base font-normal text-neutral-500 sm:text-lg'>
            Social
          </h2>
          {socialPlatforms.map((platform) => {
            const url = social.get(platform);
            return url ? (
              <a
                key={platform}
                href={url}
                target='_blank'
                rel='noopener noreferrer'
                className={itemClass}
              >
                {socialNames[platform]}
              </a>
            ) : null;
          })}
          {!social.size && (
            <p className='py-2 text-sm text-neutral-500'>
              {isSpanish ? "Próximamente" : "Coming soon"}
            </p>
          )}
        </section>

        <section className='min-w-0 rounded-md bg-white px-3 py-4 sm:px-5'>
          <h2 className='mb-2 text-base font-normal text-neutral-500 sm:text-lg'>
            {isSpanish ? "Legal y privacidad" : "Legal & privacy"}
          </h2>
          <Link href='/privacy' className={itemClass}>
            {copy.footer.privacy}
          </Link>
          <button
            type='button'
            className={`${itemClass} text-left`}
            onClick={() => dispatch(openPreferences())}
          >
            {copy.footer.cookies}
          </button>
          {contact.addresses.map((address) => (
            <div
              key={address.title}
              className='mt-4 border-t border-neutral-200 pt-3 text-sm'
            >
              <p className='font-medium'>{address.title}</p>
              <p className='mt-1 whitespace-pre-line leading-relaxed text-neutral-600'>
                {address.lines}
              </p>
            </div>
          ))}
        </section>

        <section className='min-w-0 rounded-md bg-white px-3 py-4 sm:px-5'>
          <h2 className='mb-2 text-base font-normal text-neutral-500 sm:text-lg'>
            {isSpanish ? "Idioma" : "Language"}
          </h2>
          <p className='py-2 text-sm sm:text-base'>
            {language === "es"
              ? "Español"
              : language === "nl"
                ? "Nederlands"
                : language === "de"
                  ? "Deutsch"
                  : language === "ar"
                    ? "العربية"
                    : "English"}
          </p>
          <p className='mt-4 text-sm leading-relaxed text-neutral-600'>
            {copy.tagline}
          </p>
        </section>
      </div>
      <div className='mx-auto mt-5 flex max-w-[1600px] flex-col gap-1 px-2 text-sm text-neutral-500 sm:flex-row sm:justify-between'>
        <span>
          © {new Date().getFullYear()} {copy.brand}
        </span>
        <span>{copy.footer.rights}</span>
      </div>
    </footer>
  );
}
