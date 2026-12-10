import { useState } from 'react';
import type { Category } from '@/types';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';

interface DeleteConfirmToastProps {
  title: string;
  message: string;
  confirmLabel?: string;
  reassignOptions?: Category[];
  onConfirm: (reassignTo?: string) => void | Promise<void>;
  onCancel: () => void;
}

export function DeleteConfirmToast({
  title,
  message,
  confirmLabel = 'Confirm delete',
  reassignOptions,
  onConfirm,
  onCancel,
}: DeleteConfirmToastProps) {
  const [reassignTo, setReassignTo] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      await onConfirm(reassignTo || undefined);
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="min-w-[16rem] text-sm text-primaryText">
      <p className="font-medium text-heading">{title}</p>
      <p className="mt-1 text-secondaryText">{message}</p>
      {reassignOptions && reassignOptions.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-mutedText">
            Optional: move products to another category before delete
          </p>
          <AnimatedSelect
            aria-label="Reassign products to"
            value={reassignTo}
            onChange={setReassignTo}
            options={[
              { value: '', label: 'Do not reassign products' },
              ...reassignOptions.map((category) => ({
                value: category._id,
                label: category.name,
              })),
            ]}
          />
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary px-3 py-1.5 text-xs disabled:opacity-60"
          disabled={isConfirming}
          onClick={() => void handleConfirm()}
        >
          {isConfirming ? 'Deleting...' : confirmLabel}
        </button>
      </div>
    </div>
  );
}
