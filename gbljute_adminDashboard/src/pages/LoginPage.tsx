import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCredentials } from '@/store';
import { useLoginMutation, useLoginTwoFactorMutation } from '@/services/api';
import type { AuthResponse } from '@/types';
import { getErrorMessage, hasAdminAccess, normalizeUser } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { BrandMark } from '@/components/layout/BrandMark';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const redirectTarget = (state: unknown) => {
  const from = (state as { from?: { pathname?: string } } | null)?.from?.pathname;
  // Only allow in-app paths.
  return from && from.startsWith('/') && !from.startsWith('//') && from !== '/login' ? from : '/';
};

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const [login, { isLoading }] = useLoginMutation();
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Second step, when the account has two-factor sign-in on.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [verifyTwoFactor, { isLoading: verifying }] = useLoginTwoFactorMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated && hasAdminAccess(user)) {
    return <Navigate to={redirectTarget(location.state)} replace />;
  }

  const finishSignIn = (session: AuthResponse) => {
    const nextUser = normalizeUser(session.user);
    if (!hasAdminAccess(nextUser)) {
      setFormError('This account does not have admin access.');
      return;
    }
    dispatch(setCredentials({ user: nextUser, accessToken: session.accessToken, refreshToken: session.refreshToken }));
    toast.success(`Welcome back${nextUser.name ? `, ${nextUser.name.split(' ')[0]}` : ''}.`);
    navigate(redirectTarget(location.state), { replace: true });
  };

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const response = await login(values).unwrap();
      if ('twoFactorRequired' in response.data) {
        setChallenge(response.data.challengeToken);
        setCode('');
        setUseRecovery(false);
        return;
      }
      finishSignIn(response.data);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Sign-in failed. Check your email and password.'));
    }
  };

  const onVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!challenge) return;
    setFormError(null);
    try {
      const response = await verifyTwoFactor({ challengeToken: challenge, code: code.trim() }).unwrap();
      finishSignIn(response.data);
    } catch (error) {
      const message = getErrorMessage(error, 'That code did not work. Try again.');
      if ((error as { data?: { code?: string } })?.data?.code === 'TWO_FACTOR_EXPIRED') {
        setChallenge(null);
      }
      setFormError(message);
      setCode('');
    }
  };

  const backToPassword = () => {
    setChallenge(null);
    setCode('');
    setFormError(null);
  };

  const trackCapsLock = (event: React.KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState?.('CapsLock') ?? false);

  return (
    <div className="grid min-h-dvh bg-muted lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel (wide screens) */}
      <aside className="relative hidden overflow-hidden bg-forest-deep text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, #c4a574 0 1px, transparent 1px 14px), repeating-linear-gradient(-45deg, #c4a574 0 1px, transparent 1px 14px)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <BrandMark size={40} className="rounded-[9px] ring-1 ring-white/15" />
          <div className="leading-tight">
            <p className="font-display text-lg font-semibold">GBL Jute</p>
            <p className="text-sm text-white/70">Admin</p>
          </div>
        </div>
        <div className="relative max-w-md space-y-4">
          <p className="text-eyebrow !text-jute">Back office</p>
          <h2 className="font-display text-3xl font-semibold leading-tight !text-white">
            Catalogue, quotations and buyers in one place.
          </h2>
          <p className="text-[15px] leading-relaxed text-white/75">
            Manage handmade jute and seagrass products, answer RFQs and keep the website up to date.
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-white/60">
          <Icon name="lock" size={14} /> Restricted area. Access is for authorised staff only.
        </p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark size={36} />
            <p className="font-display text-lg font-semibold text-heading">GBL Jute Admin</p>
          </div>

          {challenge ? (
            <>
              <h1 className="text-page-title">Two-step verification</h1>
              <p className="mt-1.5 text-sm text-secondary-text">
                {useRecovery
                  ? 'Enter one of the recovery codes you saved when you set up two-step verification. Each code works once.'
                  : 'Open your authenticator app and enter the 6-digit code for GBL Jute Admin.'}
              </p>
              <form onSubmit={onVerify} noValidate className="mt-8 space-y-5">
                {formError && <Alert tone="danger">{formError}</Alert>}
                <FormField label={useRecovery ? 'Recovery code' : 'Verification code'} htmlFor="login-code" required>
                  <FormInput
                    id="login-code"
                    key={useRecovery ? 'recovery' : 'totp'}
                    autoFocus
                    autoComplete="one-time-code"
                    inputMode={useRecovery ? 'text' : 'numeric'}
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={useRecovery ? 12 : 6}
                    placeholder={useRecovery ? 'xxxx-xxxx' : '123456'}
                    className={useRecovery ? 'font-mono' : 'font-mono text-lg tracking-[0.4em]'}
                    value={code}
                    onChange={(event) =>
                      setCode(useRecovery ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                  />
                </FormField>
                <Button
                  type="submit"
                  fullWidth
                  loading={verifying}
                  loadingText="Checking…"
                  disabled={useRecovery ? code.trim().length < 8 : code.length !== 6}
                  className="h-10"
                >
                  Verify and sign in
                </Button>
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <button
                    type="button"
                    className="font-medium text-primary-700 hover:underline"
                    onClick={() => {
                      setUseRecovery((value) => !value);
                      setCode('');
                      setFormError(null);
                    }}
                  >
                    {useRecovery ? 'Use the authenticator app' : 'Use a recovery code'}
                  </button>
                  <button type="button" className="text-secondary-text hover:text-heading" onClick={backToPassword}>
                    Back
                  </button>
                </div>
              </form>
              <p className="mt-8 text-xs leading-relaxed text-muted-text">
                Lost your phone and your recovery codes? A super admin can reset two-step verification for your account.
              </p>
            </>
          ) : (
          <>
          <h1 className="text-page-title">Sign in</h1>
          <p className="mt-1.5 text-sm text-secondary-text">Use your staff account to continue.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
            {formError && <Alert tone="danger">{formError}</Alert>}

            <FormField label="Email" htmlFor="login-email" error={errors.email?.message} required>
              <FormInput
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                placeholder="name@company.com"
                error={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" error={errors.password?.message} required>
              <div className="relative">
                <FormInput
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pr-11"
                  error={Boolean(errors.password)}
                  onKeyUp={trackCapsLock}
                  onKeyDown={trackCapsLock}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-text hover:text-heading"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  <Icon name={showPassword ? 'x' : 'eye'} size={18} />
                </button>
              </div>
              {capsLock && (
                <p className="flex items-center gap-1 text-xs text-warning">
                  <Icon name="alertTriangle" size={13} /> Caps Lock is on
                </p>
              )}
            </FormField>

            <Button type="submit" fullWidth loading={isLoading} loadingText="Signing in…" className="h-10">
              Sign in
            </Button>
          </form>

          <p className="mt-8 text-xs leading-relaxed text-muted-text">
            Forgot your password or need an account? Ask the site administrator.
          </p>
          </>
          )}
        </div>
      </main>
    </div>
  );
}
