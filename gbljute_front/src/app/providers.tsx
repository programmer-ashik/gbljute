'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Provider } from 'react-redux';
import { ToastContainer } from 'react-toastify';
import { makeStore, type AppStore } from '@/store/store';
import { setLanguage, useAppSelector } from '@/store';
import { writeLanguage } from '@/utils/storage';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { AuthBar } from '@/components/layout/AuthBar';
import { CookieBanner } from '@/components/cookies/CookieBanner';
import { ConsentScripts } from '@/components/cookies/ConsentScripts';
import { AuthInitializer } from '@/components/auth/AuthInitializer';
import { LanguageSurface } from '@/components/i18n/LanguageSurface';
import { localeFromPath } from '@/i18n/locales';
import type { Language, CmsPublicContent } from '@/types';

function LocaleSyncInner({
  store,
}: {
  store: AppStore;
}) {
  const pathname = usePathname();

  useEffect(() => {
    const fromPath = localeFromPath(pathname);
    const current = store.getState().locale.language;
    // Unprefixed pages keep the current selection. The root layout may still
    // contain the language from the first server render after navigation.
    if (fromPath && fromPath !== current) {
      store.dispatch(setLanguage(fromPath));
    }
  }, [pathname, store]);

  return null;
}

function LocalePersistence() {
  const language = useAppSelector((state) => state.locale.language);
  useEffect(() => {
    writeLanguage(language);
  }, [language]);
  return null;
}

export function Providers({
  children,
  language,
  cms,
}: {
  children: ReactNode;
  language: Language;
  cms?: CmsPublicContent | null;
}) {
  const pathname = usePathname();
  const hideChrome = pathname === '/login' || pathname === '/register';
  const standaloneBookReader = pathname === '/catalogue/book';
  useEffect(() => {
    if (!standaloneBookReader) return;

    const root = document.documentElement;
    const body = document.body;
    const previousStyles = {
      rootHeight: root.style.height,
      rootOverflow: root.style.overflow,
      bodyHeight: body.style.height,
      bodyMinHeight: body.style.minHeight,
      bodyOverflow: body.style.overflow,
    };
    root.style.height = '100%';
    root.style.overflow = 'hidden';
    body.style.height = '100dvh';
    body.style.minHeight = '0';
    body.style.overflow = 'hidden';

    return () => {
      root.style.height = previousStyles.rootHeight;
      root.style.overflow = previousStyles.rootOverflow;
      body.style.height = previousStyles.bodyHeight;
      body.style.minHeight = previousStyles.bodyMinHeight;
      body.style.overflow = previousStyles.bodyOverflow;
    };
  }, [standaloneBookReader]);
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore(language);
  }

  return (
    <Provider store={storeRef.current}>
      <AuthInitializer>
        <LocaleSyncInner store={storeRef.current} />
        <LocalePersistence />
        <div
          className={`flex max-w-[100vw] flex-col overflow-x-clip bg-canvas ${
            standaloneBookReader ? 'h-dvh overflow-hidden' : 'min-h-screen'
          } ${hideChrome || standaloneBookReader ? '' : 'pb-16 md:pb-20'}`}
        >
          {standaloneBookReader ? null : hideChrome ? <AuthBar /> : <Header initialCms={cms} />}
          <main
            className={
              standaloneBookReader
                ? 'h-full min-h-0 overflow-hidden'
                : 'flex-1 overflow-x-clip'
            }
          >
            <LanguageSurface>{children}</LanguageSurface>
          </main>
          {hideChrome || standaloneBookReader ? null : <Footer initialCms={cms} />}
          {standaloneBookReader ? null : <CookieBanner />}
          {standaloneBookReader ? null : <ConsentScripts />}
        </div>
      </AuthInitializer>
      {standaloneBookReader ? null : (
        <ToastContainer position="bottom-right" theme="light" newestOnTop />
      )}
    </Provider>
  );
}
