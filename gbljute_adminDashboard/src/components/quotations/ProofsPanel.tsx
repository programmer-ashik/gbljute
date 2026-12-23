import { useState } from 'react';
import { toast } from 'react-toastify';
import { useAddQuotationProofMutation } from '@/services/api';
import { Badge, Button, EmptyState, type BadgeTone } from '@/components/ui';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormInput';
import { useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import type { ProofStatus, Quotation, QuotationItem, QuotationProof, UploadedFile } from '@/types';
import { FileLinks, FilePicker } from './FilePicker';
import { dateTimeFormat, isHttps, needsProof } from './workflow';

const PROOF_STATUS: Record<ProofStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Waiting for buyer', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  'changes-requested': { label: 'Changes requested', tone: 'danger' },
};

const CLOSED = new Set(['draft', 'declined', 'expired', 'order']);

/** Design proofs per customized line. The quotation cannot become an order until every one is approved. */
export function ProofsPanel({ quotation }: { quotation: Quotation }) {
  const proofs = quotation.proofs ?? [];
  const lines = quotation.items.filter((item) => item.lineId && (needsProof(item) || proofs.some((proof) => proof.lineId === item.lineId)));

  if (!lines.length) {
    return (
      <EmptyState
        compact
        icon="palette"
        title="No design approval needed"
        description="Only lines with a customization or branding need a proof before production."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-secondary-text">
        Upload a proof for each customized line. The buyer approves it or asks for changes from their account. The quotation can only become an order once every
        latest proof is approved.
      </p>
      {lines.map((item) => (
        <LineProofs
          key={item.lineId}
          quotation={quotation}
          item={item}
          proofs={proofs.filter((proof) => proof.lineId === item.lineId).sort((a, b) => b.version - a.version)}
        />
      ))}
    </div>
  );
}

function LineProofs({ quotation, item, proofs }: { quotation: Quotation; item: QuotationItem; proofs: QuotationProof[] }) {
  const readOnly = useReadOnly();
  const [addProof, { isLoading }] = useAddQuotationProofMutation();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const latest = proofs[0];
  const canAdd = !readOnly && !CLOSED.has(quotation.status) && latest?.status !== 'approved';
  const status = latest ? PROOF_STATUS[latest.status] : null;
  const noteId = `proof-note-${item.lineId}`;

  const submit = async () => {
    const file = files[0];
    if (!file) return;
    try {
      await addProof({ id: quotation._id, lineId: item.lineId!, file, note: note.trim() || undefined }).unwrap();
      toast.success(`Proof sent to the buyer for ${item.name}`);
      setFiles([]);
      setNote('');
      setAdding(false);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The proof could not be added'));
    }
  };

  return (
    <article className="surface-card space-y-3 p-4" aria-label={`Proofs for ${item.name}`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-heading">{item.name}</p>
        {status ? <Badge tone={status.tone}>{status.label}</Badge> : <Badge tone="neutral">No proof yet</Badge>}
        {canAdd && !adding && (
          <Button size="sm" variant={latest ? 'secondary' : 'primary'} icon="upload" className="ml-auto" onClick={() => setAdding(true)}>
            {latest ? 'Upload new version' : 'Upload proof'}
          </Button>
        )}
      </div>

      {latest?.status === 'changes-requested' && latest.decisionNote && (
        <p className="whitespace-pre-line rounded-lg bg-error-muted px-3 py-2 text-sm text-heading">
          <span className="mb-0.5 block text-xs text-secondary-text">Buyer asked for</span>
          {latest.decisionNote}
        </p>
      )}

      {adding && (
        <div className="space-y-3 rounded-lg bg-surface-foreground p-3">
          <FilePicker files={files} onChange={setFiles} max={1} label="Choose file" />
          <FormField label="Note for the buyer" htmlFor={noteId} hint="Optional. For example, what changed in this version.">
            <FormTextarea id={noteId} rows={2} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button size="sm" icon="mail" disabled={!files.length} loading={isLoading} loadingText="Sending…" onClick={() => void submit()}>
              Send proof v{(latest?.version ?? 0) + 1}
            </Button>
          </div>
        </div>
      )}

      {proofs.length > 0 && (
        <ol className="divide-y divide-border-default rounded-lg border border-border-default">
          {proofs.map((proof) => (
            <li key={proof._id} className="flex gap-3 px-3 py-2.5">
              {isHttps(proof.file.url) && /\.(jpe?g|png|webp|gif|svg)(\?|$)/i.test(proof.file.url) ? (
                <a href={proof.file.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <img src={proof.file.url} alt={`Proof version ${proof.version}`} loading="lazy" className="h-14 w-14 rounded-md border border-border-default object-cover" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex flex-wrap items-center gap-x-2 text-heading">
                  <span className="font-medium">Version {proof.version}</span>
                  <span className="text-xs text-muted-text">
                    <time dateTime={proof.uploadedAt}>{dateTimeFormat.format(new Date(proof.uploadedAt))}</time>
                  </span>
                  <Badge tone={PROOF_STATUS[proof.status].tone}>{PROOF_STATUS[proof.status].label}</Badge>
                </p>
                <FileLinks files={[proof.file]} />
                {proof.note && <p className="mt-1 whitespace-pre-line text-secondary-text">{proof.note}</p>}
                {proof.decidedAt && proof !== proofs[0] && proof.decisionNote && (
                  <p className="mt-1 whitespace-pre-line text-xs text-muted-text">Buyer: {proof.decisionNote}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
