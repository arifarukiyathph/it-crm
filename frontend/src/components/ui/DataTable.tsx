import type { ReactNode } from "react";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export default function DataTable<T extends { id: string }>({
  columns,
  rows,
  onSelect,
  renderActions,
  emptyMessage = "No matching records. Change the search or filters.",
}: {
  columns: Column<T>[];
  rows: T[];
  onSelect?: (row: T) => void;
  renderActions?: (row: T) => ReactNode;
  emptyMessage?: string;
}) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>;
  const hasActions = Boolean(renderActions || onSelect);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b text-slate-500">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={`whitespace-nowrap px-2 py-2 font-medium ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
            {hasActions && <th className="px-2 py-2 text-right font-medium">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b last:border-0 hover:bg-slate-50">
              {columns.map((c) => (
                <td key={c.header} className={`px-2 py-2.5 align-top ${c.className ?? ""}`}>
                  {c.cell(r)}
                </td>
              ))}
              {hasActions && (
                <td className="whitespace-nowrap px-2 py-2.5 text-right align-top">
                  {renderActions ? (
                    renderActions(r)
                  ) : (
                    <button className="text-brand underline" onClick={() => onSelect?.(r)}>
                      View
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
