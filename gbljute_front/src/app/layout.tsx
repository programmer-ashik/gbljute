import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import { getRequestLanguage } from "@/lib/language";
import { fetchCmsContent } from "@/lib/cms";
import { SITE_URL } from "@/utils/constants";
import { t } from "@/i18n/dictionary";
import { LOCALE_OG, SUPPORTED_LOCALES } from "@/i18n/locales";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${copy.brand} — ${copy.tagline}`,
      template: `%s — ${copy.brand}`,
    },
    description: copy.hero.slides[0]?.subtitle ?? copy.tagline,
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
    },
    openGraph: {
      type: "website",
      locale: LOCALE_OG[language],
      siteName: copy.brand,
      url: SITE_URL,
    },
    alternates: {
      canonical: SITE_URL,
      languages: Object.fromEntries(
        SUPPORTED_LOCALES.map((locale) => [locale, SITE_URL]),
      ),
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const language = await getRequestLanguage();
  const cms = await fetchCmsContent(language);

  return (
    <html
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      className='overflow-x-clip'
      suppressHydrationWarning
    >
      <body className='overflow-x-clip' suppressHydrationWarning>
        <Providers language={language} cms={cms}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
