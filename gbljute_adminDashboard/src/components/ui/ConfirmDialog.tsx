import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for deletes and other actions that cannot be undone. */
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Branded, accessible replacement for window.confirm().
 *
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title: 'Delete banner?', danger: true }))) return;
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((next) => {
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={options !== null}
        title={options?.title ?? ''}
        onClose={() => settle(false)}
        size="sm"
        role="alertdialog"
        closeOnBackdrop={!options?.danger}
        footer={
          <>
            <Button variant="secondary" onClick={() => settle(false)} data-autofocus={options?.danger ? true : undefined}>
              {options?.cancelLabel ?? 'Cancel'}
            </Button>
            <Button variant={options?.danger ? 'danger' : 'primary'} onClick={() => settle(true)} data-autofocus={options?.danger ? undefined : true}>
              {options?.confirmLabel ?? (options?.danger ? 'Delete' : 'Confirm')}
            </Button>
          </>
        }
      >
        {options?.message ? (
          <div className="text-sm text-primary-text">{options.message}</div>
        ) : (
          <p className="text-sm text-secondary-text">Please confirm to continue.</p>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside <ConfirmProvider>.');
  return confirm;
}
