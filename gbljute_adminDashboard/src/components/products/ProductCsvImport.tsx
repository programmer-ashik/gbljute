import { useState } from 'react';
import { useImportProductCsvMutation } from '@/services/api/endpoints/productsApi';
import { getErrorMessage } from '@/utils';

export function ProductCsvImport() {
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState('');
  const [run, result] = useImportProductCsvMutation();
  const inspect = async (apply: boolean) => {
    setPreview('');
    const response = await run({ csv, apply });
    if (!apply && response.data?.data.every(row => ['ready', 'unchanged'].includes(row.status))) setPreview(csv);
  };
  return <details className="rounded border p-3">
    <summary>Import products from CSV</summary>
    <p>Required columns are name, category, sku, basePrice and image. Optional columns are subcategory, stock, description and variants (JSON array). Imported products start as drafts.</p>
    <input aria-label="Product CSV" type="file" accept=".csv,text/csv" disabled={result.isLoading}
      onChange={async e => { setPreview(''); result.reset(); setCsv(await e.target.files?.[0]?.text() ?? ''); }} />
    <button type="button" className="btn-secondary" disabled={!csv || result.isLoading} onClick={() => void inspect(false)}>Validate rows</button>
    <button type="button" className="btn-primary" disabled={!preview || preview !== csv || result.isLoading} onClick={() => void inspect(true)}>Create drafts</button>
    {result.error && <p role="alert">{getErrorMessage(result.error)}</p>}
    <ul aria-live="polite">{result.data?.data.map(r => <li key={r.row}>Row {r.row} · {r.status} {r.message}</li>)}</ul>
  </details>;
}
