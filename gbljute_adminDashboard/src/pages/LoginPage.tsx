import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCredentials } from '@/store';
import { useLoginMutation } from '@/services/api';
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

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const response = await login(values).unwrap();
      const { user: loggedInUser, accessToken, refreshToken } = response.data;
      const nextUser = normalizeUser(loggedInUser);

      if (!hasAdminAccess(nextUser)) {
        setFormError('This account does not have admin access.');
        return;
      }

      dispatch(setCredentials({ user: nextUser, accessToken, refreshToken }));
      toast.success(`Welcome back${nextUser.name ? `, ${nextUser.name.split(' ')[0]}` : ''}.`);
      navigate(redirectTarget(location.state), { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Sign-in failed. Check your email and password.'));
    }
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
        </div>
      </main>
    </div>
  );
}
