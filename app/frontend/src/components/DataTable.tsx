import {
  flexRender,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";

export const dataTableFeatures = tableFeatures({});

export function DataTable<TData extends object>({
  columns,
  data,
  emptyMessage = "No rows to display.",
  caption,
}: {
  columns: ColumnDef<typeof dataTableFeatures, TData, any>[];
  data: TData[];
  emptyMessage?: string;
  caption?: string;
}) {
  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
  });

  return (
    <div className="table-wrap">
      <table className="data-table">
        {caption ? <caption className="data-table-caption">{caption}</caption> : null}
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="data-table-empty" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
