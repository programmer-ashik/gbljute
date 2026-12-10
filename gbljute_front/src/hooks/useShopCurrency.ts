'use client';

import { useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCurrency } from '@/store';
import { useGetAppSettingsQuery } from '@/services/api';
import { formatMoney, normalizeFxRates } from '@/utils/money';
import type { CurrencyCode } from '@/types';

export function useShopCurrency(channel: 'auto' | 'b2b' | 'b2c' = 'auto') {
  const dispatch = useAppDispatch();
  const { language, currency: preferred } = useAppSelector((state) => state.locale);
  const { data } = useGetAppSettingsQuery();
  const settings = data?.data;
  const ready = Boolean(settings);
  const b2b = settings?.businessMode?.b2b !== false;
  const b2c = settings?.businessMode?.b2c !== false;
  const rates = normalizeFxRates(settings?.fxRates);
  const walletAddress = settings?.fxRates?.usdtWalletAddress ?? '';

  const currency: CurrencyCode = useMemo(() => {
    if (!ready) return preferred === 'USDT' ? 'EUR' : preferred;
    if (channel === 'b2b' && b2b) return 'USDT';
    if (b2c) return preferred === 'USDT' ? 'EUR' : preferred;
    if (b2b) return 'USDT';
    return preferred === 'USDT' ? 'EUR' : preferred;
  }, [b2b, b2c, channel, preferred, ready]);

  const canChangeCurrency = ready && b2c && channel !== 'b2b';
  const usdtOnly = ready && b2b && !b2c;

  useEffect(() => {
    if (!ready || channel !== 'auto') return;
    if (!b2c && b2b && preferred !== 'USDT') {
      dispatch(setCurrency('USDT'));
    }
    if (b2c && preferred === 'USDT') {
      dispatch(setCurrency('EUR'));
    }
  }, [b2b, b2c, channel, dispatch, preferred, ready]);

  return {
    language,
    currency,
    preferred,
    canChangeCurrency,
    ready,
    b2b,
    b2c,
    rates,
    walletAddress,
    usdtOnly,
    format: (amountEur: number) => formatMoney(amountEur, currency, language, rates),
  };
}
