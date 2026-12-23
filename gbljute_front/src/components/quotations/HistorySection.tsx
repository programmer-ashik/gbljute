import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { Language } from '@/types';
import type { BuyerQuotation } from '@/types/quotation';
import { Pill, Section, dateTimeFormat, moneyFormat } from './shared';

/** Every quote and counter-offer, newest first. Shown once there is more than one round. */
export function HistorySection({ quotation, copy, language }: { quotation: BuyerQuotation; copy: QuotationCopy; language: Language }) {
  const versions = [...(quotation.versions ?? [])].sort((a, b) => b.number - a.number);
  if (versions.length < 2) return null;
  const money = moneyFormat(language, quotation.currency ?? 'EUR');
  const when = dateTimeFormat(language);
  const nameOf = (lineId: string) => quotation.items.find((item) => item.lineId === lineId)?.name ?? '';

  return (
    <Section id="history" title={copy.historyTitle}>
      <ul className="space-y-3">
        {versions.map((version) => {
          const fromUs = version.by === 'staff';
          return (
            <li key={version.number}>
              <details className="group border border-line bg-white">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
                  <span className="font-medium text-ink">{fillCopy(copy.version, { n: version.number })}</span>
                  <span className="text-ink-muted">{copy.versionBy[version.by]}</span>
                  <Pill tone={version.status === 'accepted' ? 'success' : version.status === 'open' ? 'info' : 'neutral'}>
                    {copy.versionStatus[version.status]}
                  </Pill>
                  <time dateTime={version.createdAt} className="ms-auto text-xs text-ink-muted">
                    {when.format(new Date(version.createdAt))}
                  </time>
                </summary>
                <div className="border-t border-line px-4 py-3 text-sm">
                  <table className="w-full">
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">{copy.product}</th>
                        <th scope="col">{copy.quantity}</th>
                        <th scope="col">{fromUs ? copy.unitPrice : copy.target}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {version.lines.map((line) => {
                        const price = fromUs ? line.unitPrice : line.targetPrice;
                        return (
                          <tr key={line.lineId}>
                            <td className="py-1 pe-3">{nameOf(line.lineId)}</td>
                            <td className="py-1 pe-3 text-end tabular-nums">{line.quantity}</td>
                            <td className="py-1 text-end tabular-nums">{price != null ? money.format(price) : '–'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {fromUs && version.total != null && (
                    <p className="mt-2 text-end font-medium tabular-nums">
                      {copy.total}: {money.format(version.total)}
                    </p>
                  )}
                  {version.note && (
                    <p className="mt-3 whitespace-pre-line text-ink-muted">
                      <span className="text-ink">{fromUs ? copy.teamNote : copy.yourNote}: </span>
                      {version.note}
                    </p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
