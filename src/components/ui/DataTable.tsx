import type { ReactNode } from 'react'

export type DataTableColumn<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  width?: string
}

type DataTableProps<T> = {
  rows: T[]
  columns: DataTableColumn<T>[]
  getRowKey: (row: T) => string
  renderMobileCard?: (row: T) => ReactNode
  caption?: string
}

export default function DataTable<T>({
  rows,
  columns,
  getRowKey,
  renderMobileCard,
  caption,
}: DataTableProps<T>) {
  return (
    <div className={renderMobileCard ? 'nw-table-has-cards' : ''}>
      <div className="nw-table-wrap">
        <table className="nw-table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} style={col.width ? { width: col.width } : undefined}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((col) => (
                  <td key={col.key}>{col.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {renderMobileCard && (
        <div className="nw-table-cards">
          {rows.map((row) => (
            <div key={getRowKey(row)} className="nw-card">
              {renderMobileCard(row)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
