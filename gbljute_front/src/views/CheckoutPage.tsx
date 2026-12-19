'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement } from '@stripe/react-stripe-js';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import {
  useCreateOrderMutation,
  useCreatePaymentIntentMutation,
  useGetCartQuery,
} from '@/services/api';
import { isEuVatId, isReverseChargeEligible, netFromGross, vatLabel } from '@/utils/money';
import { t } from '@/i18n/dictionary';
import { useQuoteFromCart } from '@/hooks/useQuoteFromCart';
import { useShopCurrency } from '@/hooks/useShopCurrency';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { PriceNotice } from '@/components/product/PriceNotice';
import type { CurrencyCode, Language, PaymentMethod } from '@/types';

const schema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(6),
  street: z.string().min(2),
  city: z.string().min(2),
  state: z.string().optional(),
  postalCode: z.string().min(2),
  country: z.string().min(2),
  vatId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

const FIAT_METHODS = ['card', 'klarna', 'ideal', 'bancontact', 'paypal'] as const;

export function CheckoutPage() {
  const { language, currency, usdtOnly, format, walletAddress, rates } = useShopCurrency();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const copy = t(language);
  const { data } = useGetCartQuery(undefined, { skip: !isAuthenticated });
  const [createIntent] = useCreatePaymentIntentMutation();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>(usdtOnly ? 'usdt' : 'card');

  useEffect(() => {
    if (usdtOnly) {
      setMethod('usdt');
      setClientSecret(null);
      return;
    }
    setMethod((current) => (current === 'usdt' ? 'card' : current));
  }, [usdtOnly]);

  const subtotal = isAuthenticated
    ? (data?.data.items ?? []).reduce((sum, item) => sum + item.price * item.quantity, 0)
    : guestItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const { canSee } = usePriceAccess();

  if (isAuthenticated && !canSee) {
    // The server refuses orders from accounts that are not approved; say why up front.
    return (
      <section className="mx-auto max-w-xl px-6 py-20">
        <h1 className="font-display text-3xl">{copy.checkout.title}</h1>
        <PriceNotice state="locked" variant="block" className="mt-6" />
        <Link href="/cart" className="mt-6 inline-block text-sm underline underline-offset-4">
          {copy.cart.title}
        </Link>
      </section>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl">{copy.checkout.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">{copy.checkout.needAccount}</p>
        <Link href="/login?next=/checkout" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-xs uppercase tracking-[0.18em] text-canvas">
          {copy.nav.login}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="font-display text-4xl font-semibold">{copy.checkout.title}</h1>
      <CheckoutForm
        language={language}
        currency={currency}
        usdtOnly={usdtOnly}
        walletAddress={walletAddress}
        usdtToEur={rates.usdtToEur}
        format={format}
        subtotal={subtotal}
        method={method}
        setMethod={setMethod}
        clientSecret={clientSecret}
        onReadyForStripe={async () => {
          if (usdtOnly) return;
          try {
            const result = await createIntent({ currency }).unwrap();
            setClientSecret(result.data.clientSecret);
          } catch {
            setClientSecret(null);
          }
        }}
      />
    </section>
  );
}

function CheckoutForm({
  language,
  currency,
  usdtOnly,
  walletAddress,
  usdtToEur,
  format,
  subtotal,
  method,
  setMethod,
  clientSecret,
  onReadyForStripe,
}: {
  language: Language;
  currency: CurrencyCode;
  usdtOnly: boolean;
  walletAddress: string;
  usdtToEur: number;
  format: (amountEur: number) => string;
  subtotal: number;
  method: PaymentMethod;
  setMethod: (value: PaymentMethod) => void;
  clientSecret: string | null;
  onReadyForStripe: () => Promise<void>;
}) {
  const copy = t(language);
  const router = useRouter();
  const [createOrder, { isLoading }] = useCreateOrderMutation();
  const { goToQuotation, pending: quoting } = useQuoteFromCart();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      country: 'Spain',
      vatId: '',
    },
  });
  const vatId = form.watch('vatId');
  const reverseCharge = isReverseChargeEligible(vatId);
  const payable = reverseCharge ? netFromGross(subtotal) : subtotal;

  const onSubmit = async (values: FormValues) => {
    if (values.vatId && !isEuVatId(values.vatId)) {
      toast.error(copy.checkout.vatHint);
      return;
    }
    if (!usdtOnly && stripePromise && !clientSecret) {
      await onReadyForStripe();
      return;
    }
    const order = await createOrder({
      shippingAddress: {
        fullName: values.fullName,
        phone: values.phone,
        street: values.street,
        city: values.city,
        state: values.state,
        postalCode: values.postalCode,
        country: values.country,
      },
      paymentMethod: usdtOnly ? 'usdt' : method,
      vatId: values.vatId ? values.vatId.toUpperCase() : undefined,
      currency: usdtOnly ? 'USDT' : currency,
    }).unwrap();
    toast.success(copy.checkout.success);
    router.push(`/orders/${order.data._id}`);
  };

  const stripeOptions = useMemo(
    () =>
      !usdtOnly && clientSecret
        ? {
            clientSecret,
            appearance: {
              theme: 'stripe' as const,
              variables: {
                colorPrimary: '#1A1A1A',
                colorBackground: '#FBF9F5',
                colorText: '#1A1A1A',
                fontFamily: 'Inter, sans-serif',
              },
            },
          }
        : undefined,
    [clientSecret, usdtOnly],
  );

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="mt-10 grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        <h2 className="text-xs uppercase tracking-[0.18em] text-ink-muted">{copy.checkout.shipping}</h2>
        {[
          ['fullName', copy.auth.name],
          ['phone', copy.wholesale.phone],
          ['street', copy.checkout.street],
          ['city', copy.checkout.city],
          ['postalCode', copy.checkout.postalCode],
          ['country', copy.wholesale.country],
        ].map(([name, label]) => (
          <label key={name} className="block text-sm">
            <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{label}</span>
            <input
              {...form.register(name as keyof FormValues)}
              className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
            />
          </label>
        ))}
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.checkout.vatId}</span>
          <input
            {...form.register('vatId')}
            placeholder="DE123456789"
            className="mt-1 w-full border-b border-line bg-transparent py-2 uppercase outline-none"
          />
          <span className="mt-2 block text-xs text-ink-muted">
            {reverseCharge ? copy.checkout.vatValid : copy.checkout.vatHint}
          </span>
        </label>

        <div className="pt-6">
          <h2 className="text-xs uppercase tracking-[0.18em] text-ink-muted">{copy.checkout.payWith}</h2>
          {usdtOnly ? (
            <div className="mt-4 space-y-3 border border-ink bg-ink px-4 py-4 text-canvas">
              <p className="text-xs uppercase tracking-[0.12em]">{copy.checkout.methods.usdt}</p>
              <p className="text-sm font-normal normal-case tracking-normal text-canvas/80">
                {copy.checkout.usdtHint}
              </p>
              {walletAddress ? (
                <p className="break-all text-sm font-normal normal-case tracking-normal">
                  <span className="text-canvas/70">{copy.checkout.usdtWallet}: </span>
                  {walletAddress}
                </p>
              ) : null}
              <p className="text-xs font-normal normal-case tracking-normal text-canvas/70">
                {copy.checkout.usdtRate} {usdtToEur} EUR
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {FIAT_METHODS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMethod(item)}
                  className={`border px-3 py-3 text-left text-xs uppercase tracking-[0.12em] ${
                    method === item ? 'border-ink bg-ink text-canvas' : 'border-line'
                  }`}
                >
                  {copy.checkout.methods[item]}
                </button>
              ))}
              <div className="border border-line px-3 py-3 text-xs uppercase tracking-[0.12em] text-ink-muted">
                {copy.checkout.methods.wallets}
              </div>
            </div>
          )}
        </div>

        {!usdtOnly && stripePromise && stripeOptions ? (
          <Elements stripe={stripePromise} options={stripeOptions}>
            <div className="pt-4">
              <PaymentElement />
            </div>
          </Elements>
        ) : null}
      </div>

      <aside className="h-fit border border-line p-6">
        <p className="text-sm">
          {copy.cart.subtotal}: {format(payable)}{' '}
          <span className="text-ink-muted">{vatLabel(language, reverseCharge)}</span>
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="mt-6 w-full rounded-full bg-ink py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas disabled:opacity-40"
        >
          {copy.checkout.placeOrder}
        </button>
        <button
          type="button"
          onClick={() => void goToQuotation()}
          disabled={quoting}
          className="mt-3 w-full rounded-full border border-ink py-3 text-xs font-semibold uppercase tracking-[0.18em] disabled:opacity-40"
        >
          {copy.cart.quotation}
        </button>
      </aside>
    </form>
  );
}
