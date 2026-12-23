import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAcceptInviteMutation, useGetInviteInfoQuery } from '@/services/api';
import { getErrorMessage } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { Alert, Button, Spinner, buttonClass } from '@/components/ui';
import { BrandMark } from '@/components/layout/BrandMark';

const rules = [
  { test: (value: string) => value.length >= 12, label: 'At least 12 characters' },
  { test: (value: string) => /[A-Za-z]/.test(value) && /[^A-Za-z]/.test(value), label: 'Letters plus numbers or symbols' },
];

/** Public page behind the invitation email: the new staff member chooses a password. */
export function AcceptInvitePage() {
  const [params] = useSearchParams();
  // Keep the token in memory and remove it from the address bar (and from Referer headers).
  const [token] = useState(() => params.get('token') ?? '');
  useEffect(() => {
    if (params.get('token')) window.history.replaceState(null, '', window.location.pathname);
  }, [params]);

  const { data, isLoading, error } = useGetInviteInfoQuery(token, { skip: !token });
  const [accept, { isLoading: saving, isSuccess }] = useAcceptInviteMutation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const strong = rules.every((rule) => rule.test(password));
  const matches = password.length > 0 && password === confirm;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    try {
      await accept({ token, password }).unwrap();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not set your password'));
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted px-4 py-12">
      <div className="surface-card w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark size={36} />
          <p className="font-display text-lg font-semibold text-heading">GBL Jute Admin</p>
        </div>

        {!token ? (
          <Alert tone="danger" title="This link is incomplete">Open the link from your invitation email again.</Alert>
        ) : isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : error ? (
          <Alert tone="danger" title="This invitation can no longer be used">
            {getErrorMessage(error, 'The link has expired or was already used.')} Ask an administrator to send a new invitation.
          </Alert>
        ) : isSuccess ? (
          <div className="space-y-4">
            <Alert tone="success" title="Your password is set">You can now sign in with {data?.data.email}.</Alert>
            <p className="text-sm text-secondary-text">After signing in, turn on two-step verification under Settings → Account and security.</p>
            <Link to="/login" className={buttonClass('primary')}>Go to sign in</Link>
          </div>
        ) : (
          <>
            <h1 className="text-page-title">Welcome, {data?.data.name}</h1>
            <p className="mt-1.5 text-sm text-secondary-text">Choose a password for {data?.data.email}.</p>
            <form onSubmit={submit} noValidate className="mt-6 space-y-5">
              {formError && <Alert tone="danger">{formError}</Alert>}
              {/* Lets password managers save the right account. */}
              <input type="email" autoComplete="username" value={data?.data.email ?? ''} readOnly hidden />
              <FormField label="New password" htmlFor="invite-password" required>
                <FormInput
                  id="invite-password"
                  type="password"
                  autoComplete="new-password"
                  autoFocus
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </FormField>
              <ul className="space-y-1 text-xs" aria-live="polite">
                {rules.map((rule) => (
                  <li key={rule.label} className={rule.test(password) ? 'text-success' : 'text-muted-text'}>
                    {rule.test(password) ? '✓' : '•'} {rule.label}
                  </li>
                ))}
              </ul>
              <FormField label="Repeat password" htmlFor="invite-confirm" required error={confirm && !matches ? 'The passwords do not match' : undefined}>
                <FormInput id="invite-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
              </FormField>
              <Button type="submit" fullWidth loading={saving} loadingText="Saving…" disabled={!strong || !matches}>
                Set password
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
