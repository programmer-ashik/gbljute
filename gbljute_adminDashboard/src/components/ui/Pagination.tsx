import { Icon } from './Icon';

interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  /** What is being counted, e.g. "products". */
  itemLabel?: string;
}

export function Pagination({ page, total, limit, onPageChange, itemLabel = 'results' }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter((item) => {
    if (totalPages <= 7) return true;
    if (item === 1 || item === totalPages) return true;
    return Math.abs(item - page) <= 1;
  });

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-secondary-text" aria-live="polite">
        Showing <span className="font-medium text-heading">{start}–{end}</span> of{' '}
        <span className="font-medium text-heading">{total}</span> {itemLabel}
      </p>
      {totalPages > 1 && (
        <ul className="flex items-center gap-1">
          <li>
            <button
              type="button"
              className="btn-secondary btn-sm btn-icon"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
            >
              <Icon name="chevronLeft" size={16} />
            </button>
          </li>
          {pages.map((item, index) => {
            const previous = pages[index - 1];
            const showEllipsis = previous !== undefined && item - previous > 1;
            const current = item === page;
            return (
              <li key={item} className="flex items-center gap-1">
                {showEllipsis && (
                  <span className="px-1 text-muted-text" aria-hidden="true">
                    …
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-current={current ? 'page' : undefined}
                  aria-label={`Page ${item}`}
                  className={`${current ? 'btn-primary' : 'btn-ghost'} btn-sm min-w-8 tabular-nums`}
                >
                  {item}
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              className="btn-secondary btn-sm btn-icon"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
            >
              <Icon name="chevronRight" size={16} />
            </button>
          </li>
        </ul>
      )}
    </nav>
  );
}
