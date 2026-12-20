import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { refreshSession } from '@/services/session';

/** Downloads one factory's Excel for a price request. Retries once after refreshing the session. */
/** Same rule as the server: FPR-2026-001_Rahman-Jute-Mills.xlsx */
export const excelFileName = (number: string, factory: string) => {
  const safe = factory.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
  return `${number}${safe ? `_${safe}` : ''}.xlsx`;
};

export async function downloadPriceRequestExcel(requestId: string, supplierId: string, fallbackName: string): Promise<void> {
  const url = `${API_BASE_URL}/price-requests/${requestId}/excel?supplier=${encodeURIComponent(supplierId)}`;
  const get = (token: string | null) =>
    fetch(url, { credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
  let response = await get(getAccessToken());
  if (response.status === 401) response = await get(await refreshSession());
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message || 'Could not create the Excel file');
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const blob = await response.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
