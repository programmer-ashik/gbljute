import type { LocalizedText } from '@/types/cms.types';

export const emptyText = (): LocalizedText => ({
  en: '',
  es: '',
  nl: '',
  de: '',
  ar: '',
});

/**
 * Links typed by staff and shown on the public site: a site path such as /contact,
 * or a full https:// address. Rejects javascript:, data: and protocol-relative (//) links.
 */
export const isSafeLink = (value: string) => /^(\/(?!\/)\S*|https:\/\/\S+)$/i.test(value.trim());
