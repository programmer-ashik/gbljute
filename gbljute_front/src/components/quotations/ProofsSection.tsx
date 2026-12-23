'use client';

import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { useDecideProofMutation } from '@/services/api';
import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { Language } from '@/types';
import type { BuyerProof, BuyerQuotation } from '@/types/quotation';
import { FieldError, FileLinks, Pill, Section, btnPrimary, btnQuiet, btnSecondary, dateTimeFormat, errorText, inputClass, isStale, labelClass, type PillTone } from './shared';

const TONE: Record<BuyerProof['status'], PillTone> = { pending: 'attention', approved: 'success', 'changes-requested': 'danger' };
const isImage = (url: string) => /^https:\/\/.+\.(jpe?g|png|webp|gif|svg)(\?|$)/i.test(url);

/** The latest design proof per line, which the buyer approves or sends back. */
export function ProofsSection({ quotation, copy, language, onStale }: { quotation: BuyerQuotation; copy: QuotationCopy; language: Language; onStale: () => void }) {
  const proofs = quotation.proofs ?? [];
  const latest = new Map<string, BuyerProof>();
  for (const proof of proofs) {
    const current = latest.get(proof.lineId);
    if (!current || proof.version > current.version) latest.set(proof.lineId, proof);
  }
  const lines = quotation.items.filter((item) => item.lineId && latest.has(item.lineId));
  if (!lines.length) return null;

  return (
    <Section id="proofs" title={copy.proofsTitle} intro={copy.proofsIntro}>
      <ul className="space-y-6">
        {lines.map((item) => (
          <li key={item.lineId}>
            <ProofCard
              quotationId={quotation._id}
              name={item.name}
              proof={latest.get(item.lineId!)!}
              copy={copy}
              language={language}
              onStale={onStale}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function ProofCard({
  quotationId,
  name,
  proof,
  copy,
  language,
  onStale,
}: {
  quotationId: string;
  name: string;
  proof: BuyerProof;
  copy: QuotationCopy;
  language: Language;
  onStale: () => void;
}) {
  const [decide, { isLoading }] = useDecideProofMutation();
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const noteId = useId();
  const noteError = tried && !note.trim() ? copy.changesRequired : undefined;

  const send = async (decision: 'approve' | 'changes') => {
    if (decision === 'changes') {
      setTried(true);
      if (!note.trim()) return;
    }
    try {
      await decide({ id: quotationId, proofId: proof._id, decision, note: note.trim() || undefined }).unwrap();
      toast.success(decision === 'approve' ? copy.proofApproved : copy.proofChangesSent);
      setChanging(false);
      setNote('');
    } catch (error) {
      toast.error(errorText(error, copy));
      if (isStale(error)) onStale();
    }
  };

  return (
    <article aria-label={name} className="grid gap-5 border border-line bg-white p-5 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <div>
        {isImage(proof.file.url) ? (
          <a href={proof.file.url} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={proof.file.url} alt={`${name}, ${fillCopy(copy.proofVersion, { n: proof.version })}`} className="aspect-square w-full border border-line object-contain" loading="lazy" />
            <span className="sr-only"> {copy.opensNewTab}</span>
          </a>
        ) : (
          <div className="flex aspect-square items-center justify-center border border-line bg-sand/30 p-3 text-center">
            <FileLinks files={[{ url: proof.file.url, name: proof.file.name || copy.openFile }]} copy={copy} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-ink">{name}</p>
          <Pill tone={TONE[proof.status]}>{copy.proofStatus[proof.status]}</Pill>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          {fillCopy(copy.proofVersion, { n: proof.version })} · <time dateTime={proof.uploadedAt}>{dateTimeFormat(language).format(new Date(proof.uploadedAt))}</time>
        </p>
        {proof.note && <p className="mt-3 whitespace-pre-line text-sm text-ink">{proof.note}</p>}
        {isImage(proof.file.url) && (
          <div className="mt-3">
            <FileLinks files={[{ url: proof.file.url, name: proof.file.name || copy.openFile }]} copy={copy} />
          </div>
        )}
        {proof.status === 'changes-requested' && proof.decisionNote && (
          <p className="mt-3 border-s-2 border-line ps-3 text-sm text-ink-muted">
            <span className="sr-only">{copy.yourNote}: </span>
            {proof.decisionNote}
          </p>
        )}

        {proof.status === 'pending' && !changing && (
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} disabled={isLoading} onClick={() => void send('approve')}>
              {copy.approve}
            </button>
            <button type="button" className={btnSecondary} onClick={() => setChanging(true)}>
              {copy.requestChanges}
            </button>
          </div>
        )}
        {proof.status === 'pending' && changing && (
          <div className="mt-5">
            <label htmlFor={noteId} className={labelClass}>
              {copy.changesLabel}
            </label>
            <textarea
              id={noteId}
              rows={3}
              maxLength={2000}
              className={`${inputClass} mt-2`}
              aria-invalid={Boolean(noteError) || undefined}
              aria-describedby={noteError ? `${noteId}-error` : undefined}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <FieldError id={`${noteId}-error`}>{noteError}</FieldError>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" className={btnPrimary} disabled={isLoading} onClick={() => void send('changes')}>
                {copy.sendChanges}
              </button>
              <button type="button" className={btnQuiet} onClick={() => setChanging(false)}>
                {copy.cancel}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
