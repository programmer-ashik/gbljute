import { useState } from 'react';
import { useImportProductCsvMutation } from '@/services/api/endpoints/productsApi';
import { getErrorMessage } from '@/utils';
import { Alert, Badge, Button, Modal, type BadgeTone } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const rowTone: Record<string, BadgeTone> = { ready: 'info', unchanged: 'neutral', created: 'success', error: 'danger' };

/**
 * "Import CSV" button + dialog. Two steps: validate the file, then create
 * the products as drafts (only enabled after a clean validation of the same file).
 */
export function ProductCsvImport() {
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState('');
  const [run, result] = useImportProductCsvMutation();

  const inspect = async (apply: boolean) => {
    setPreview('');
    const response = await run({ csv, apply });
    if (!apply && response.data?.data.every((row) => ['ready', 'unchanged'].includes(row.status))) setPreview(csv);
  };

  const close = () => {
    setOpen(false);
    setCsv('');
    setFileName('');
    setPreview('');
    result.reset();
  };

  const rows = result.data?.data ?? [];
  const problems = rows.filter((row) => row.status === 'error').length;

  return (
    <>
      <Button variant="secondary" icon="upload" onClick={() => setOpen(true)}>
        Import CSV
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Import products from CSV"
        description="Imported products start as drafts, so nothing goes live until you publish it."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Close
            </Button>
            <Button
              variant="secondary"
              icon="checkCircle"
              disabled={!csv}
              loading={result.isLoading && !preview}
              onClick={() => void inspect(false)}
            >
              Validate rows
            </Button>
            <Button
              icon="plus"
              disabled={!preview || preview !== csv}
              loading={result.isLoading && Boolean(preview)}
              onClick={() => void inspect(true)}
            >
              Create drafts
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-surface-foreground px-4 py-3 text-sm text-secondary-text">
            <p>
              <span className="font-medium text-heading">Required columns:</span> name, category, sku, basePrice, image
            </p>
            <p className="mt-1">
              <span className="font-medium text-heading">Optional:</span> subcategory, stock, description, variants (JSON
              array)
            </p>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-strong bg-muted px-6 py-8 text-center transition-colors hover:border-accent focus-within:border-accent">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-card text-secondary-text ring-1 ring-border-default">
              <Icon name="upload" size={18} />
            </span>
            <span className="text-sm font-medium text-heading">{fileName || 'Choose a CSV file'}</span>
            <span className="text-xs text-muted-text">{fileName ? 'Click to choose another file' : '.csv, UTF-8'}</span>
            <input
              aria-label="Product CSV file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={result.isLoading}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                setPreview('');
                result.reset();
                setFileName(file?.name ?? '');
                setCsv((await file?.text()) ?? '');
              }}
            />
          </label>

          {result.error && <Alert tone="danger">{getErrorMessage(result.error)}</Alert>}

          {rows.length > 0 && (
            <div className="space-y-2" aria-live="polite">
              <p className="text-sm font-medium text-heading">
                {rows.length} {rows.length === 1 ? 'row' : 'rows'} checked
                {problems > 0 ? ` · ${problems} need fixing` : ' · all good'}
              </p>
              <ul className="max-h-64 divide-y divide-border-default overflow-y-auto rounded-lg border border-border-default">
                {rows.map((row) => (
                  <li key={row.row} className="flex items-start gap-3 px-3 py-2 text-sm">
                    <span className="w-14 shrink-0 tabular-nums text-muted-text">Row {row.row}</span>
                    <Badge tone={rowTone[row.status] ?? 'neutral'} className="capitalize">{row.status}</Badge>
                    <span className="min-w-0 flex-1 text-secondary-text">{row.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
