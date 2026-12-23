'use client';

import { useEffect, useId, useState } from 'react';
import { toast } from 'react-toastify';
import { apiSlice, useGetQuotationThreadQuery, usePostQuotationMessageMutation } from '@/services/api';
import { useAppDispatch } from '@/store';
import type { QuotationCopy } from '@/i18n/quotations';
import type { Language, UploadedFile } from '@/types';
import type { BuyerQuotation } from '@/types/quotation';
import { AttachmentPicker } from './AttachmentPicker';
import { FileLinks, Section, btnPrimary, dateTimeFormat, errorText, inputClass } from './shared';

/** One message thread per quotation; checks for replies every minute while the page is open. */
export function MessagesSection({ quotation, copy, language }: { quotation: BuyerQuotation; copy: QuotationCopy; language: Language }) {
  const dispatch = useAppDispatch();
  const { data, isLoading, isError, refetch } = useGetQuotationThreadQuery(quotation._id, { pollingInterval: 60_000, refetchOnFocus: true });
  const [post, { isLoading: posting }] = usePostQuotationMessageMutation();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const bodyId = useId();
  const messages = data?.data ?? [];
  const when = dateTimeFormat(language);
  const unread = quotation.unreadForBuyer ?? 0;

  // Reading the thread clears the unread count on the server; refresh the quotation lists too.
  useEffect(() => {
    if (data && unread > 0) dispatch(apiSlice.util.invalidateTags(['Quotations']));
  }, [data, unread, dispatch]);

  const send = async () => {
    if (!body.trim() && !files.length) return;
    try {
      await post({ id: quotation._id, body: body.trim() || undefined, attachments: files.length ? files : undefined }).unwrap();
      setBody('');
      setFiles([]);
    } catch (error) {
      toast.error(errorText(error, copy));
    }
  };

  return (
    <Section id="messages" title={copy.messagesTitle} intro={copy.messagesIntro}>
      {isLoading ? (
        <p className="text-sm text-ink-muted" aria-busy="true">
          …
        </p>
      ) : isError ? (
        <p className="text-sm text-ink">
          {copy.loadError}{' '}
          <button type="button" className="underline underline-offset-4" onClick={() => void refetch()}>
            {copy.retry}
          </button>
        </p>
      ) : messages.length === 0 ? (
        <p className="text-sm text-ink-muted">{copy.messagesEmpty}</p>
      ) : (
        <ol className="space-y-4" aria-live="polite">
          {messages.map((message) => {
            const mine = message.author === 'buyer';
            return (
              <li key={message._id} className={mine ? 'ps-8 sm:ps-16' : 'pe-8 sm:pe-16'}>
                <article className={`border p-4 ${mine ? 'border-line bg-white' : 'border-forest/20 bg-forest/5'}`}>
                  <p className="text-xs text-ink-muted">
                    <span className="font-medium text-ink">{mine ? copy.you : message.authorName ? `${message.authorName} · ${copy.team}` : copy.team}</span>
                    {' · '}
                    <time dateTime={message.createdAt}>{when.format(new Date(message.createdAt))}</time>
                  </p>
                  {message.body && <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink">{message.body}</p>}
                  {message.attachments.length > 0 && (
                    <div className="mt-2">
                      <FileLinks files={message.attachments} copy={copy} />
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      )}

      <form
        className="mt-6 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label htmlFor={bodyId} className="sr-only">
          {copy.messageLabel}
        </label>
        <textarea
          id={bodyId}
          rows={4}
          maxLength={4000}
          placeholder={copy.messagePlaceholder}
          className={inputClass}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <AttachmentPicker files={files} onChange={setFiles} copy={copy} />
          <button type="submit" className={btnPrimary} disabled={posting || (!body.trim() && !files.length)}>
            {posting ? copy.sending : copy.send}
          </button>
        </div>
      </form>
    </Section>
  );
}
