'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCredentials } from '@/store';
import { useLoginMutation, useRegisterMutation } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { tradeText } from '@/i18n/trade';
import { LOCALE_INTL } from '@/i18n/locales';

// ISO 3166-1 alpha-2. Names are shown in the visitor's language by the browser.
const COUNTRY_CODES =
  'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW'.split(
    ' ',
  );

const schema = z.object({
  name: z.string().trim().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  companyName: z.string().trim().min(2).max(160),
  country: z.string().regex(/^[A-Z]{2}$/),
  vatNumber: z
    .string()
    .trim()
    .max(20)
    .regex(/^[A-Za-z0-9 .-]*$/),
  eoriNumber: z
    .string()
    .trim()
    .max(20)
    .regex(/^[A-Za-z0-9]*$/),
});

type FormValues = z.infer<typeof schema>;

const inputClass =
  'mt-1 w-full border-b border-line bg-transparent py-2 outline-none focus:border-forest aria-[invalid=true]:border-red-700';

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const trade = tradeText(language);
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [login] = useLoginMutation();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { vatNumber: '', eoriNumber: '', country: '' },
  });
  const errors = form.formState.errors;

  const countries = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([LOCALE_INTL[language]], { type: 'region' });
    } catch {
      names = null;
    }
    return COUNTRY_CODES.map((code) => ({ code, name: names?.of(code) ?? code })).sort((a, b) =>
      a.name.localeCompare(b.name, LOCALE_INTL[language]),
    );
  }, [language]);

  const onSubmit = async (values: FormValues) => {
    try {
      await submitRegistration(values);
    } catch (error) {
      const message = (error as { data?: { message?: string } })?.data?.message;
      toast.error(message || copy.auth.invalidCredentials);
    }
  };

  const submitRegistration = async (values: FormValues) => {
    await registerUser({
      ...values,
      vatNumber: values.vatNumber.toUpperCase() || undefined,
      eoriNumber: values.eoriNumber.toUpperCase() || undefined,
    }).unwrap();
    const session = await login({ email: values.email, password: values.password }).unwrap();
    dispatch(
      setCredentials({
        user: session.data.user,
        accessToken: session.data.accessToken ?? session.data.token,
        refreshToken: session.data.refreshToken,
      }),
    );
    toast.success(trade.registered);
    router.push('/');
  };

  const optional = <span className="text-ink-muted"> ({trade.optional})</span>;

  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="font-display text-3xl font-semibold">{copy.auth.registerTitle}</h1>
      <p className="mt-3 text-sm text-ink-muted">{trade.reviewNote}</p>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <label className="block text-sm">
          {copy.auth.name}
          <input autoComplete="name" aria-invalid={Boolean(errors.name)} {...form.register('name')} className={inputClass} />
        </label>
        <label className="block text-sm">
          {copy.auth.email}
          <input type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...form.register('email')} className={inputClass} />
        </label>
        <label className="block text-sm">
          {copy.auth.password}
          <input type="password" autoComplete="new-password" aria-invalid={Boolean(errors.password)} {...form.register('password')} className={inputClass} />
        </label>
        <label className="block text-sm">
          {trade.company}
          <input autoComplete="organization" aria-invalid={Boolean(errors.companyName)} {...form.register('companyName')} className={inputClass} />
        </label>
        <label className="block text-sm">
          {trade.country}
          <select autoComplete="country" aria-invalid={Boolean(errors.country)} {...form.register('country')} className={inputClass}>
            <option value="">{trade.countryPlaceholder}</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm">
            {trade.vat}
            {optional}
            <input aria-invalid={Boolean(errors.vatNumber)} aria-describedby="vat-hint" {...form.register('vatNumber')} className={`${inputClass} uppercase`} />
          </label>
          <label className="block text-sm">
            {trade.eori}
            {optional}
            <input aria-invalid={Boolean(errors.eoriNumber)} {...form.register('eoriNumber')} className={`${inputClass} uppercase`} />
          </label>
        </div>
        <p id="vat-hint" className="-mt-2 text-xs text-ink-muted">
          {trade.vatHint}
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-full bg-forest py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas hover:bg-forest-deep disabled:opacity-50"
        >
          {copy.auth.submitRegister}
        </button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">
        {copy.auth.hasAccount}{' '}
        <Link href="/login" className="underline">
          {copy.nav.login}
        </Link>
      </p>
    </section>
  );
}
