'use client';

import { useEffect } from 'react';
import { useAppSelector } from '@/store';

const loadScript = (id: string, src: string, inner?: string) => {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  if (inner) {
    script.innerHTML = inner;
  } else {
    script.src = src;
    script.async = true;
  }
  document.head.appendChild(script);
};

const removeScript = (id: string) => {
  document.getElementById(id)?.remove();
};

export function ConsentScripts() {
  const consent = useAppSelector((state) => state.consent.value);
  const analytics = Boolean(consent?.analytics);
  const marketing = Boolean(consent?.marketing);

  useEffect(() => {
    const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
    const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

    if (analytics) {
      if (plausible) {
        loadScript(
          'gbl-plausible',
          `https://plausible.io/js/script.js`,
        );
        const existing = document.getElementById('gbl-plausible');
        existing?.setAttribute('data-domain', plausible);
      }
      if (ga) {
        loadScript('gbl-ga-src', `https://www.googletagmanager.com/gtag/js?id=${ga}`);
        loadScript(
          'gbl-ga-init',
          '',
          `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('consent','update',{analytics_storage:'granted'});gtag('config','${ga}',{anonymize_ip:true});`,
        );
      }
    } else {
      removeScript('gbl-plausible');
      removeScript('gbl-ga-src');
      removeScript('gbl-ga-init');
    }
  }, [analytics]);

  useEffect(() => {
    const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    const ads = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;

    if (marketing) {
      if (pixel) {
        loadScript(
          'gbl-meta',
          '',
          `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`,
        );
      }
      if (ads) {
        loadScript(
          'gbl-ads',
          '',
          `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});gtag('config','${ads}');`,
        );
      }
    } else {
      removeScript('gbl-meta');
      removeScript('gbl-ads');
    }
  }, [marketing]);

  return null;
}
