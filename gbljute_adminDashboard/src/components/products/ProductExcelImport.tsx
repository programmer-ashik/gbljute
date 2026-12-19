import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useGetCategoryTreeQuery } from '@/services/api';
import { useImportProductRowsMutation } from '@/services/api/endpoints/productsApi';
import { useUploadProductImagesMutation } from '@/services/api/endpoints/uploadApi';
import { getErrorMessage } from '@/utils';
import { Alert, Badge, Button, Modal, type BadgeTone } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import {
  downloadImportTemplate, matchPhotos, pendingPhotoUrl, readImportFile, referencedPhotoNames, withPhotoUrls,
  type ImportRow,
} from '@/components/products/productImport';

const statusTone: Record<string, BadgeTone> = { ready: 'info', unchanged: 'neutral', created: 'success', error: 'danger' };
const statusLabel: Record<string, string> = { ready: 'Ready', unchanged: 'Already imported', created: 'Created', error: 'Fix' };
const UPLOAD_BATCH = 12;

type ReportRow = { row: number; rows: number[]; product: string; status: string; message?: string };

/**
 * "Import Excel" button and dialog: download the template, choose the filled
 * sheet and the photo folder, check every row, then create the products as drafts.
 */
export function ProductExcelImport() {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [unknownHeaders, setUnknownHeaders] = useState<string[]>([]);
  const [readError, setReadError] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [report, setReport] = useState<ReportRow[]>([]);
  const [checked, setChecked] = useState(false);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const { data: tree } = useGetCategoryTreeQuery(undefined, { skip: !open });
  const [importRows] = useImportProductRowsMutation();
  const [uploadPhotos] = useUploadProductImagesMutation();

  const photoNames = useMemo(() => referencedPhotoNames(rows), [rows]);
  const { matched, missing } = useMemo(() => matchPhotos(photoNames, photos), [photoNames, photos]);
  const problems = report.filter((row) => row.status === 'error').length;
  const ready = report.filter((row) => row.status === 'ready').length;
  const created = report.filter((row) => row.status === 'created').length;

  const resetCheck = () => {
    setReport([]);
    setChecked(false);
  };

  const close = () => {
    if (busy) return;
    setOpen(false);
    setFileName('');
    setRows([]);
    setUnknownHeaders([]);
    setReadError('');
    setPhotos([]);
    setProgress('');
    resetCheck();
  };

  const chooseSheet = async (file?: File) => {
    resetCheck();
    setReadError('');
    setRows([]);
    setUnknownHeaders([]);
    setFileName(file?.name ?? '');
    if (!file) return;
    try {
      const result = await readImportFile(file);
      if (!result.rows.length) setReadError('The Products sheet has no filled rows.');
      setRows(result.rows);
      setUnknownHeaders(result.unknownHeaders);
    } catch (error) {
      setReadError(getErrorMessage(error, 'This file could not be read. Save it as .xlsx and try again.'));
    }
  };

  const addPhotos = (files: FileList | null) => {
    if (!files?.length) return;
    resetCheck();
    const images = [...files].filter((file) => /^image\//.test(file.type) || /\.(jpe?g|png|webp|avif|gif)$/i.test(file.name));
    setPhotos((current) => {
      const names = new Set(current.map((file) => file.name.toLowerCase()));
      return [...current, ...images.filter((file) => !names.has(file.name.toLowerCase()))];
    });
  };

  const check = async () => {
    setBusy(true);
    setProgress('Checking rows…');
    try {
      const response = await importRows({ rows: withPhotoUrls(rows, pendingPhotoUrl), apply: false }).unwrap();
      setReport(response.data);
      setChecked(true);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The rows could not be checked'));
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const create = async () => {
    setBusy(true);
    try {
      const urls = new Map<string, string>();
      const toUpload = [...matched.entries()];
      for (let start = 0; start < toUpload.length; start += UPLOAD_BATCH) {
        const batch = toUpload.slice(start, start + UPLOAD_BATCH);
        setProgress(`Uploading photos ${Math.min(start + batch.length, toUpload.length)} of ${toUpload.length}…`);
        const result = await uploadPhotos(batch.map(([, file]) => file)).unwrap();
        batch.forEach(([name], index) => {
          const url = result.data[index]?.url;
          if (url) urls.set(name, url);
        });
      }
      setProgress('Creating drafts and starting translations…');
      const response = await importRows({ rows: withPhotoUrls(rows, (name) => urls.get(name) ?? pendingPhotoUrl(name)), apply: true }).unwrap();
      setReport(response.data);
      const done = response.data.filter((row) => row.status === 'created').length;
      if (done) toast.success(`${done} draft product${done === 1 ? '' : 's'} created. Translations run in the background.`);
      else toast.error('No products were created. See the list for what to fix.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Import failed'));
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const template = async () => {
    setTemplateBusy(true);
    try {
      await downloadImportTemplate(tree?.data ?? []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The template could not be created'));
    } finally {
      setTemplateBusy(false);
    }
  };

  const canCheck = rows.length > 0 && !missing.length && !busy;
  const finished = created > 0 && !ready;

  return (
    <>
      <Button variant="secondary" icon="upload" onClick={() => setOpen(true)}>
        Import Excel
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Import products from Excel"
        description="Every product is saved as a draft, so nothing goes live until you publish it."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              {finished ? 'Done' : 'Close'}
            </Button>
            {!finished && (
              <Button variant="secondary" icon="checkCircle" disabled={!canCheck} loading={busy && !checked} onClick={() => void check()}>
                Check rows
              </Button>
            )}
            {!finished && (
              <Button icon="plus" disabled={!checked || problems > 0 || !ready || busy} loading={busy && checked} onClick={() => void create()}>
                {ready ? `Create ${ready} draft${ready === 1 ? '' : 's'}` : 'Create drafts'}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          <ol className="grid gap-3 sm:grid-cols-3">
            <li className="rounded-lg border border-border-default p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">Step 1</p>
              <p className="mt-1 text-sm font-medium text-heading">Fill in the template</p>
              <p className="mt-1 text-xs text-secondary-text">One row per variant. The template lists your categories and explains every column.</p>
              <Button variant="secondary" size="sm" icon="download" className="mt-3" loading={templateBusy} onClick={() => void template()}>
                Download template
              </Button>
            </li>
            <li className="rounded-lg border border-border-default p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">Step 2</p>
              <p className="mt-1 text-sm font-medium text-heading">Choose the filled sheet</p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border-strong px-3 py-2 text-sm hover:border-accent focus-within:border-accent">
                <Icon name="fileText" size={16} />
                <span className="min-w-0 truncate">{fileName || 'Choose .xlsx file'}</span>
                <input aria-label="Excel file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only"
                  disabled={busy} onChange={(event) => { void chooseSheet(event.target.files?.[0]); event.target.value = ''; }} />
              </label>
              {rows.length > 0 && <p className="mt-2 text-xs text-secondary-text">{rows.length} filled row{rows.length === 1 ? '' : 's'} found</p>}
            </li>
            <li className="rounded-lg border border-border-default p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">Step 3</p>
              <p className="mt-1 text-sm font-medium text-heading">Add the photos</p>
              <p className="mt-1 text-xs text-secondary-text">JPG, PNG or WebP named as in the Photos column. They upload only when you create the drafts.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-md border border-border-strong px-3 py-1.5 text-xs font-medium hover:border-accent focus-within:border-accent">
                  Choose folder
                  <input aria-label="Photo folder" type="file" multiple className="sr-only" disabled={busy}
                    {...{ webkitdirectory: '', directory: '' }}
                    onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }} />
                </label>
                <label className="cursor-pointer rounded-md border border-border-strong px-3 py-1.5 text-xs font-medium hover:border-accent focus-within:border-accent">
                  Choose photos
                  <input aria-label="Photo files" type="file" multiple accept="image/*" className="sr-only" disabled={busy}
                    onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }} />
                </label>
              </div>
              {(photos.length > 0 || photoNames.length > 0) && (
                <p className="mt-2 text-xs text-secondary-text">
                  {photos.length} photo{photos.length === 1 ? '' : 's'} chosen · {matched.size} of {photoNames.length} named in the sheet found
                </p>
              )}
            </li>
          </ol>

          {readError && <Alert tone="danger">{readError}</Alert>}
          {unknownHeaders.length > 0 && (
            <Alert tone="warning" title="Some columns are not part of the template and are ignored">
              {unknownHeaders.join(', ')}
            </Alert>
          )}
          {missing.length > 0 && (
            <Alert tone="warning" title={`${missing.length} photo${missing.length === 1 ? ' is' : 's are'} named in the sheet but not chosen`}>
              {missing.slice(0, 12).join(', ')}{missing.length > 12 ? ` and ${missing.length - 12} more` : ''}. Choose the folder that holds them, or fix the names.
            </Alert>
          )}
          {progress && (
            <p className="flex items-center gap-2 text-sm text-secondary-text" role="status">
              <Icon name="refresh" size={14} className="animate-spin" /> {progress}
            </p>
          )}

          {report.length > 0 && (
            <div className="space-y-2" aria-live="polite">
              <p className="text-sm font-medium text-heading">
                {report.length} product{report.length === 1 ? '' : 's'} in the sheet
                {problems > 0 ? ` · ${problems} ${problems === 1 ? 'needs' : 'need'} fixing in Excel, then choose the file again` : created ? ` · ${created} created` : ' · all ready'}
              </p>
              <div className="max-h-80 overflow-y-auto rounded-lg border border-border-default">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-surface-foreground text-xs text-muted-text">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Rows</th>
                      <th scope="col" className="px-3 py-2 font-medium">Product</th>
                      <th scope="col" className="px-3 py-2 font-medium">Status</th>
                      <th scope="col" className="px-3 py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {report.map((row) => (
                      <tr key={row.row}>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-text">
                          {row.rows.length > 1 ? `${row.rows[0]}–${row.rows[row.rows.length - 1]}` : row.row}
                        </td>
                        <td className="px-3 py-2 text-heading">{row.product}</td>
                        <td className="px-3 py-2"><Badge tone={statusTone[row.status] ?? 'neutral'}>{statusLabel[row.status] ?? row.status}</Badge></td>
                        <td className="px-3 py-2 text-secondary-text">{row.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
