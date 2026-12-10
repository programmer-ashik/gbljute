interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, total, limit, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter((item) => {
    if (totalPages <= 7) return true;
    if (item === 1 || item === totalPages) return true;
    return Math.abs(item - page) <= 1;
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-secondaryText">
        Showing {start}–{end} of {total}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn-secondary px-3 py-1.5 disabled:opacity-50"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        {pages.map((item, index) => {
          const previous = pages[index - 1];
          const showEllipsis = previous !== undefined && item - previous > 1;
          return (
            <span key={item} className="flex items-center gap-1">
              {showEllipsis && <span className="px-1 text-mutedText">…</span>}
              <button
                type="button"
                onClick={() => onPageChange(item)}
                className={item === page ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}
              >
                {item}
              </button>
            </span>
          );
        })}
        <button
          type="button"
          className="btn-secondary px-3 py-1.5 disabled:opacity-50"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
