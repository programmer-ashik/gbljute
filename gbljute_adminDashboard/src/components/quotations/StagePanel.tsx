import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { useUpdateQuotationStatusMutation } from '@/services/api';
import { Button, Icon, Modal } from '@/components/ui';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormInput';
import { useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import type { Quotation } from '@/types';
import { PIPELINE, STATUS_LABEL, allowedMoves, dateFormat, latestVersion, type StatusMove } from './workflow';

/** Where the quotation stands, and the moves staff can make from here. */
export function StagePanel({ quotation }: { quotation: Quotation }) {
  const readOnly = useReadOnly();
  const [updateStatus, { isLoading }] = useUpdateQuotationStatusMutation();
  const [move, setMove] = useState<StatusMove | null>(null);
  const [note, setNote] = useState('');
  const moves = readOnly ? [] : allowedMoves(quotation);
  const forward = moves.filter((item) => !item.danger);
  const closing = moves.filter((item) => item.danger);
  const blockedId = useId();
  const latest = latestVersion(quotation);

  const confirm = async () => {
    if (!move) return;
    try {
      await updateStatus({ id: quotation._id, status: move.to, note: note.trim() || undefined }).unwrap();
      toast.success(`${quotation.quotationNumber} is now ${STATUS_LABEL[move.to].toLowerCase()}`);
      setMove(null);
      setNote('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'The status could not be changed'));
    }
  };

  const blocked = moves.filter((item) => item.blocked);

  return (
    <section aria-labelledby="stage-heading" className="surface-card space-y-4 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="stage-heading" className="text-sm font-semibold text-heading">Stage</h3>
        {latest && (
          <p className="text-xs text-muted-text">
            Version {latest.number} · {latest.by === 'staff' ? 'your quote' : 'buyer’s counter-offer'}
            {latest.by === 'staff' && latest.validUntil && <> · valid to {dateFormat.format(new Date(latest.validUntil))}</>}
          </p>
        )}
      </div>

      <Stepper quotation={quotation} />

      {moves.length > 0 && (
        <div className="space-y-2 border-t border-border-default pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {forward.map((item, index) => (
              <Button
                key={item.to}
                size="sm"
                variant={index === 0 ? 'primary' : 'secondary'}
                icon={item.icon}
                disabled={Boolean(item.blocked)}
                aria-describedby={item.blocked ? blockedId : undefined}
                onClick={() => setMove(item)}
              >
                {item.label}
              </Button>
            ))}
            {closing.map((item) => (
              <Button key={item.to} size="sm" variant="ghost" icon={item.icon} className="text-error" onClick={() => setMove(item)}>
                {item.label}
              </Button>
            ))}
          </div>
          {blocked.length > 0 && (
            <p id={blockedId} className="flex gap-1.5 text-xs text-secondary-text">
              <Icon name="info" size={14} className="mt-px shrink-0" />
              <span>{blocked.map((item) => `${item.label}: ${item.blocked}`).join(' ')}</span>
            </p>
          )}
        </div>
      )}

      <Modal
        open={Boolean(move)}
        size="sm"
        title={move ? `${move.label}?` : ''}
        description={move?.explain}
        onClose={() => setMove(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMove(null)}>
              Cancel
            </Button>
            <Button variant={move?.danger ? 'danger' : 'primary'} loading={isLoading} loadingText="Saving…" onClick={() => void confirm()}>
              {move?.label}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {move && move.to !== 'sample' && (
            <p className="text-sm text-secondary-text">The buyer gets an email about the new status.</p>
          )}
          <FormField label="Internal note" htmlFor="stage-note" hint="Optional. Saved in the activity log; the buyer does not see it.">
            <FormTextarea id="stage-note" rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
        </div>
      </Modal>
    </section>
  );
}

function Stepper({ quotation }: { quotation: Quotation }) {
  const status = quotation.status;
  const offRoad = status === 'declined' || status === 'expired' || status === 'draft';
  const current = PIPELINE.indexOf(status);
  // A declined or expired quotation shows how far it got before it left the road.
  const reached = status === 'draft' ? -1 : offRoad ? furthest(quotation) : current;

  return (
    <div className="space-y-2">
      <ol className="grid grid-cols-7 gap-1" aria-label="Quotation stages">
        {PIPELINE.map((step, index) => {
          const done = index < reached || (offRoad && index === reached);
          const active = !offRoad && index === current;
          return (
            <li key={step} aria-current={active ? 'step' : undefined} className="min-w-0">
              <span
                aria-hidden="true"
                className={`block h-1.5 rounded-full ${active ? 'bg-forest' : done ? 'bg-sage' : 'bg-border-default'}`}
              />
              <span
                className={`mt-1.5 block truncate text-[11px] ${active ? 'font-semibold text-heading' : done ? 'text-secondary-text' : 'text-muted-text'}`}
              >
                {STATUS_LABEL[step]}
                <span className="sr-only">{active ? ' (current)' : done ? ' (done)' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {offRoad && (
        <p className="text-sm text-heading">
          {status === 'draft'
            ? 'Draft: not sent yet.'
            : `${STATUS_LABEL[status]}${quotation.updatedAt ? ` on ${dateFormat.format(new Date(quotation.updatedAt))}` : ''}.`}
        </p>
      )}
    </div>
  );
}

/** The last pipeline stage the quotation reached, from its activity log. */
function furthest(quotation: Quotation): number {
  let best = -1;
  for (const entry of quotation.activity ?? []) {
    const status = entry.type.startsWith('status:')
      ? entry.type.slice(7)
      : entry.type === 'quoted'
        ? 'quoted'
        : entry.type === 'countered'
          ? 'negotiating'
          : entry.type === 'accepted'
            ? 'accepted'
            : entry.type === 'submitted' || entry.type === 'created'
              ? 'new'
              : '';
    const index = PIPELINE.indexOf(status as (typeof PIPELINE)[number]);
    if (index > best) best = index;
  }
  return best;
}
