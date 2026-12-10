import { cookies, headers } from 'next/headers';
import type { Language } from '@/types';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locales';

export async function getRequestLanguage(): Promise<Language> {
  const headerLocale = (await headers()).get('x-locale');
  if (isLocale(headerLocale)) return headerLocale;

  const jar = await cookies();
  const cookieLocale = jar.get('lang')?.value;
  if (isLocale(cookieLocale)) return cookieLocale;

  return DEFAULT_LOCALE;
}
