export function buildPageWindow(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: (number | 'ellipsis')[] = [1]
  if (current > 3) pages.push('ellipsis')
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let i = start; i <= end; i += 1) pages.push(i)
  if (current < total - 2) pages.push('ellipsis')
  pages.push(total)
  return pages
}

type PaginationProps = {
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (next: number) => void
  label?: string
}

export default function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  label = 'items',
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  if (totalPages <= 1) return null

  const safePage = Math.min(Math.max(1, page), totalPages)
  const from = (safePage - 1) * pageSize + 1
  const to = Math.min(totalItems, safePage * pageSize)
  const windowItems = buildPageWindow(safePage, totalPages)

  return (
    <nav className="nw-pagination" aria-label={`Pagination for ${label}`}>
      <span className="nw-pagination-meta">
        Showing {from}–{to} of {totalItems} {label}
      </span>
      <div className="nw-pagination-controls">
        <button
          type="button"
          className="nw-page-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          ←
        </button>
        {windowItems.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`e-${idx}`} className="nw-pagination-meta" style={{ padding: '0 4px' }} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              className={`nw-page-btn ${entry === safePage ? 'is-active' : ''}`}
              aria-label={`Page ${entry}`}
              aria-current={entry === safePage ? 'page' : undefined}
              onClick={() => onPageChange(entry)}
            >
              {entry}
            </button>
          ),
        )}
        <button
          type="button"
          className="nw-page-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          →
        </button>
      </div>
    </nav>
  )
}
