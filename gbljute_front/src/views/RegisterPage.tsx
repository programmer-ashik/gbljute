'use client';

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

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [login] = useLoginMutation();
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    await registerUser(values).unwrap();
    const session = await login({ email: values.email, password: values.password }).unwrap();
    dispatch(
      setCredentials({
        user: session.data.user,
        accessToken: session.data.accessToken ?? session.data.token,
        refreshToken: session.data.refreshToken,
      }),
    );
    toast.success(copy.auth.registerTitle);
    router.push('/');
  };

  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="font-display text-3xl font-semibold">{copy.auth.registerTitle}</h1>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-5">
        <label className="block text-sm">
          {copy.auth.name}
          <input {...form.register('name')} className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none" />
        </label>
        <label className="block text-sm">
          {copy.auth.email}
          <input type="email" {...form.register('email')} className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none" />
        </label>
        <label className="block text-sm">
          {copy.auth.password}
          <input type="password" {...form.register('password')} className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none" />
        </label>
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-full bg-ink py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas"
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
