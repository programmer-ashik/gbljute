import { EmptyState } from '@/components/ui';
import type { Quotation } from '@/types';
import { activityLabel, dateTimeFormat } from './workflow';

const BY: Record<string, string> = { buyer: 'Buyer', staff: 'Your team', system: 'System' };

/** Everything that happened to the quotation, newest first. */
export function ActivityPanel({ quotation }: { quotation: Quotation }) {
  const entries = [...(quotation.activity ?? [])].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  if (!entries.length) {
    return <EmptyState compact icon="clipboard" title="No activity yet" description="Quotes, decisions and status changes are listed here." />;
  }
  return (
    <ol className="relative space-y-4 border-l border-border-default pl-5">
      {entries.map((entry, index) => (
        <li key={entry._id ?? index} className="relative">
          <span
            aria-hidden="true"
            className={`absolute -left-[1.55rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-muted ${
              entry.by === 'buyer' ? 'bg-jute' : entry.by === 'staff' ? 'bg-forest' : 'bg-sage'
            }`}
          />
          <p className="text-sm text-heading">
            {activityLabel(entry.type)}
            {entry.detail && <span className="text-secondary-text"> · {entry.detail}</span>}
          </p>
          <p className="text-xs text-muted-text">
            {BY[entry.by] ?? entry.by} · <time dateTime={entry.at}>{dateTimeFormat.format(new Date(entry.at))}</time>
          </p>
        </li>
      ))}
    </ol>
  );
}
