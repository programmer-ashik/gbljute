import { useState } from 'react';
import { toast } from 'react-toastify';
import { useAppDispatch } from '@/store';
import { setCredentials } from '@/store';
import {
  useDisableTwoFactorMutation,
  useEnableTwoFactorMutation,
  useGetTwoFactorStatusQuery,
  useRegenerateRecoveryCodesMutation,
  useStartTwoFactorSetupMutation,
} from '@/services/api';
import type { AuthResponse, TwoFactorSetup } from '@/types';
import { getErrorMessage, normalizeUser } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Modal, SkeletonText } from '@/components/ui';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const groupKey = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, 6);

function CodeInput({ id, value, onChange, label = 'Code from your authenticator app' }: { id: string; value: string; onChange: (value: string) => void; label?: string }) {
  return (
    <FormField label={label} htmlFor={id} hint="Or one of your recovery codes." required>
      <FormInput
        id={id}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={12}
        placeholder="123456"
        className="font-mono tracking-[0.2em]"
        value={value}
        onChange={(event) => onChange(event.target.value.trim())}
      />
    </FormField>
  );
}

/** Shows freshly made recovery codes once, and only closes after the admin confirms they are saved. */
function RecoveryCodesModal({ codes, onClose }: { codes: string[] | null; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  const text = `GBL Jute Admin: two-step verification recovery codes\nEach code works once.\n\n${(codes ?? []).join('\n')}\n`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Recovery codes copied');
    } catch {
      toast.error('Could not copy. Select the codes and copy them by hand.');
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gbljute-admin-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(codes)}
      title="Save your recovery codes"
      description="If you lose your phone, each of these codes signs you in once. They are shown only now."
      onClose={() => saved && onClose()}
      closeOnBackdrop={false}
      role="alertdialog"
      footer={
        <Button disabled={!saved} onClick={() => { setSaved(false); onClose(); }}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        <ul className="grid grid-cols-2 gap-2 rounded-lg border border-border-default bg-muted p-4 font-mono text-sm text-heading">
          {(codes ?? []).map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon="copy" onClick={() => void copy()}>Copy</Button>
          <Button variant="secondary" size="sm" icon="download" onClick={download}>Download .txt</Button>
        </div>
        <p className="text-sm text-secondary-text">Keep them somewhere safe and separate from your phone, such as a password manager.</p>
        <label className="flex items-center gap-2 text-sm font-medium text-heading">
          <input type="checkbox" className="h-4 w-4" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
          I have saved these codes
        </label>
      </div>
    </Modal>
  );
}

export function TwoFactorCard() {
  const dispatch = useAppDispatch();
  const { data, isLoading, isError, refetch } = useGetTwoFactorStatusQuery();
  const status = data?.data;
  const [startSetup, { isLoading: starting }] = useStartTwoFactorSetupMutation();
  const [enable, { isLoading: enabling }] = useEnableTwoFactorMutation();
  const [disable, { isLoading: disabling }] = useDisableTwoFactorMutation();
  const [regenerate, { isLoading: regenerating }] = useRegenerateRecoveryCodesMutation();

  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<'disable' | 'codes' | null>(null);
  const [password, setPassword] = useState('');
  const [dialogCode, setDialogCode] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);

  // The server signed out other sessions and sent fresh tokens for this one.
  const keepSession = (session: AuthResponse) =>
    dispatch(setCredentials({ user: normalizeUser(session.user), accessToken: session.accessToken }));

  const begin = async () => {
    try {
      const response = await startSetup().unwrap();
      setSetup(response.data);
      setSetupCode('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not start the setup'));
    }
  };

  const confirmSetup = async () => {
    try {
      const response = await enable({ code: setupCode }).unwrap();
      keepSession(response.data);
      setSetup(null);
      setCodes(response.data.recoveryCodes);
      toast.success('Two-step verification is on. Other devices were signed out.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'That code did not work'));
      setSetupCode('');
    }
  };

  const openDialog = (kind: 'disable' | 'codes') => {
    setPassword('');
    setDialogCode('');
    setDialogError(null);
    setDialog(kind);
  };

  const submitDialog = async () => {
    setDialogError(null);
    try {
      if (dialog === 'disable') {
        const response = await disable({ password, code: dialogCode }).unwrap();
        keepSession(response.data);
        toast.success('Two-step verification is off. Other devices were signed out.');
      } else {
        const response = await regenerate({ code: dialogCode }).unwrap();
        setCodes(response.data.recoveryCodes);
      }
      setDialog(null);
    } catch (error) {
      setDialogError(getErrorMessage(error, 'That did not work'));
      setDialogCode('');
    }
  };

  const enabled = Boolean(status?.enabled);
  const lowCodes = enabled && (status?.recoveryCodesLeft ?? 0) <= 3;

  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title="Two-step verification"
        description="Sign in with your password and a code from an authenticator app on your phone."
        actions={status ? <Badge tone={enabled ? 'success' : 'warning'} dot>{enabled ? 'On' : 'Off'}</Badge> : undefined}
      />
      <CardBody className="space-y-4">
        {isLoading && <SkeletonText lines={3} />}
        {isError && (
          <Alert tone="danger" title="Could not load your security settings" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
            Reload to try again.
          </Alert>
        )}

        {status && !enabled && !setup && (
          <>
            <p className="text-sm text-secondary-text">
              Staff accounts can change prices, buyers and the website. With two-step verification a stolen password is not enough to get in.
              You need an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password.
            </p>
            <Button icon="shield" loading={starting} loadingText="Preparing…" onClick={() => void begin()}>
              Set up two-step verification
            </Button>
          </>
        )}

        {setup && (
          <div className="grid gap-6 md:grid-cols-[auto_1fr]">
            <figure className="space-y-2">
              <img
                src={setup.qrDataUrl}
                width={220}
                height={220}
                alt="QR code to add GBL Jute Admin to your authenticator app"
                className="rounded-lg border border-border-default bg-white p-2"
              />
              <figcaption className="max-w-[220px] text-xs text-muted-text">Scan with your authenticator app.</figcaption>
            </figure>
            <div className="space-y-4">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-secondary-text">
                <li>Open your authenticator app and add an account.</li>
                <li>Scan the QR code, or type the key below.</li>
                <li>Enter the 6-digit code the app shows.</li>
              </ol>
              <div>
                <p className="text-eyebrow">Setup key</p>
                <p className="mt-1 select-all break-all font-mono text-sm text-heading">{groupKey(setup.secret)}</p>
              </div>
              <FormField label="6-digit code" htmlFor="two-factor-setup-code" required>
                <FormInput
                  id="two-factor-setup-code"
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className="max-w-40 font-mono text-lg tracking-[0.4em]"
                  value={setupCode}
                  onChange={(event) => setSetupCode(digitsOnly(event.target.value))}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button disabled={setupCode.length !== 6} loading={enabling} loadingText="Checking…" onClick={() => void confirmSetup()}>
                  Turn on
                </Button>
                <Button variant="ghost" onClick={() => setSetup(null)}>Cancel</Button>
              </div>
            </div>
          </div>
        )}

        {status && enabled && (
          <>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-text">Turned on</dt>
                <dd className="mt-0.5 font-medium text-heading">{status.enabledAt ? dateFormat.format(new Date(status.enabledAt)) : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-text">Recovery codes left</dt>
                <dd className={`mt-0.5 font-medium ${lowCodes ? 'text-warning' : 'text-heading'}`}>{status.recoveryCodesLeft} of 10</dd>
              </div>
            </dl>
            {lowCodes && (
              <Alert tone="warning">Only a few recovery codes are left. Make new ones so you are not locked out if you lose your phone.</Alert>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon="refresh" onClick={() => openDialog('codes')}>Make new recovery codes</Button>
              <Button variant="ghost" onClick={() => openDialog('disable')}>Turn off</Button>
            </div>
          </>
        )}
      </CardBody>

      <Modal
        open={dialog !== null}
        title={dialog === 'disable' ? 'Turn off two-step verification?' : 'Make new recovery codes?'}
        description={
          dialog === 'disable'
            ? 'Your account will be protected by your password only. Other devices will be signed out.'
            : 'Your old recovery codes stop working straight away.'
        }
        onClose={() => setDialog(null)}
        role="alertdialog"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant={dialog === 'disable' ? 'danger' : 'primary'}
              loading={disabling || regenerating}
              loadingText="Checking…"
              disabled={dialogCode.length < 6 || (dialog === 'disable' && !password)}
              onClick={() => void submitDialog()}
            >
              {dialog === 'disable' ? 'Turn off' : 'Make new codes'}
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submitDialog();
          }}
        >
          {dialogError && <Alert tone="danger">{dialogError}</Alert>}
          {dialog === 'disable' && (
            <FormField label="Your password" htmlFor="two-factor-password" required>
              <FormInput id="two-factor-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </FormField>
          )}
          <CodeInput id="two-factor-dialog-code" value={dialogCode} onChange={setDialogCode} />
          <button type="submit" hidden />
        </form>
      </Modal>

      <RecoveryCodesModal codes={codes} onClose={() => setCodes(null)} />
    </Card>
  );
}
