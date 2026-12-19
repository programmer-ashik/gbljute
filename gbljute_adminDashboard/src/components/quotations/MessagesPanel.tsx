import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useDispatch } from 'react-redux';
import { apiSlice } from '@/services/api/apiSlice';
import { useGetQuotationMessagesQuery, usePostQuotationMessageMutation } from '@/services/api';
import { Alert, Button, EmptyState, Spinner } from '@/components/ui';
import { FormTextarea } from '@/components/forms/FormInput';
import { useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import type { Quotation, UploadedFile } from '@/types';
import { FileLinks, FilePicker } from './FilePicker';
import { dateTimeFormat } from './workflow';

/** One thread per quotation. Loads only while the tab is open, and checks for replies every 30 seconds. */
export function MessagesPanel({ quotation, active }: { quotation: Quotation; active: boolean }) {
  const readOnly = useReadOnly();
  const dispatch = useDispatch();
  const { data, isLoading, isError, refetch } = useGetQuotationMessagesQuery(quotation._id, {
    skip: !active,
    pollingInterval: active ? 30_000 : 0,
    refetchOnMountOrArgChange: true,
  });
  const [post, { isLoading: posting }] = usePostQuotationMessageMutation();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const end = useRef<HTMLLIElement>(null);
  const messages = data?.data ?? [];
  const unread = quotation.unreadForStaff ?? 0;

  // Reading the thread clears the unread count on the server; refresh the list so its badge goes too.
  useEffect(() => {
    if (active && data && unread > 0) dispatch(apiSlice.util.invalidateTags(['Quotations']));
  }, [active, data, unread, dispatch]);

  useEffect(() => {
    if (active) end.current?.scrollIntoView({ block: 'nearest' });
  }, [active, messages.length]);

  const send = async () => {
    if (!body.trim() && files.length === 0) return;
    try {
      await post({ id: quotation._id, body: body.trim() || undefined, attachments: files.length ? files : undefined }).unwrap();
      setBody('');
      setFiles([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The message could not be sent'));
    }
  };

  if (quotation.status === 'draft') {
    return <p className="text-sm text-secondary-text">Messages open once the request is sent.</p>;
  }

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner label="Loading messages…" />
        </div>
      ) : isError ? (
        <Alert
          tone="danger"
          title="Messages could not be loaded"
          action={
            <Button size="sm" variant="secondary" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : messages.length === 0 ? (
        <EmptyState compact icon="mail" title="No messages yet" description="Questions and answers about this quotation appear here." />
      ) : (
        <ol className="space-y-3" aria-label="Messages" aria-live="polite">
          {messages.map((message) => {
            const mine = message.author === 'staff';
            return (
              <li key={message._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <article
                  className={`max-w-[85%] rounded-lg border px-3.5 py-2.5 ${
                    mine ? 'border-forest/15 bg-forest/5' : 'border-border-default bg-surface-card'
                  }`}
                  aria-label={`${mine ? 'Your team' : 'Buyer'}, ${dateTimeFormat.format(new Date(message.createdAt))}`}
                >
                  <p className="text-xs text-muted-text">
                    <span className="font-medium text-secondary-text">{message.authorName || (mine ? 'Your team' : 'Buyer')}</span>
                    {' · '}
                    {mine ? 'Your team' : 'Buyer'}
                    {' · '}
                    <time dateTime={message.createdAt}>{dateTimeFormat.format(new Date(message.createdAt))}</time>
                  </p>
                  {message.body && <p className="mt-1 whitespace-pre-line break-words text-sm text-primaryText">{message.body}</p>}
                  {message.attachments.length > 0 && (
                    <div className="mt-2">
                      <FileLinks files={message.attachments} />
                    </div>
                  )}
                </article>
              </li>
            );
          })}
          <li ref={end} aria-hidden="true" />
        </ol>
      )}

      {!readOnly && (
        <form
          className="surface-card space-y-3 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label htmlFor="message-body" className="sr-only">
            Message to the buyer
          </label>
          <FormTextarea
            id="message-body"
            rows={3}
            maxLength={4000}
            placeholder="Write to the buyer…"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <FilePicker files={files} onChange={setFiles} label="Attach" />
            <Button type="submit" icon="mail" loading={posting} loadingText="Sending…" disabled={!body.trim() && files.length === 0}>
              Send
            </Button>
          </div>
          <p className="text-xs text-muted-text">
            The buyer is emailed about new messages at most once every 15 minutes. Ctrl or ⌘ + Enter sends.
          </p>
        </form>
      )}
    </div>
  );
}
