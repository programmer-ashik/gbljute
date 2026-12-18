'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCredentials } from '@/store';
import { useLoginMutation } from '@/services/api';
import { tradeText } from '@/i18n/trade';
import { t } from '@/i18n/dictionary';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const params = useSearchParams();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const [login, { isLoading }] = useLoginMutation();
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      const result = await login(values).unwrap();
      if (!result.data.user) {
        // Staff account with two-step verification: that sign-in happens in the admin panel.
        toast.info(tradeText(language).staffUseAdmin);
        return;
      }
      dispatch(
        setCredentials({
          user: result.data.user,
          accessToken: result.data.accessToken ?? result.data.token,
          refreshToken: result.data.refreshToken,
        }),
      );
      // Only same-site paths: never send a visitor to another site after signing in.
      const next = params.get('next');
      router.push(next && /^\/(?![/\\])/.test(next) ? next : '/');
    } catch {
      toast.error(copy.auth.invalidCredentials);
    }
  };

  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="font-display text-3xl font-semibold">{copy.auth.loginTitle}</h1>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-5">
        <label className="block text-sm">
          {copy.auth.email}
          <input
            type="email"
            {...form.register('email')}
            className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
          />
        </label>
        <label className="block text-sm">
          {copy.auth.password}
          <input
            type="password"
            {...form.register('password')}
            className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-full bg-ink py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas"
        >
          {copy.auth.submitLogin}
        </button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">
        {copy.auth.noAccount}{' '}
        <Link href="/register" className="underline">
          {copy.nav.register}
        </Link>
      </p>
    </section>
  );
}
