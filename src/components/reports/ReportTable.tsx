import DataTable, { type Column } from "@/components/ui/DataTable";
import { centsToUSD } from "@/lib/format";
import type { Report, ReportRow } from "@/lib/csv";

// shows any report's rows, formatting money columns and right-aligning numbers
export default function ReportTable({ caption, report }: { caption: string; report: Report }) {
  const columns: Column<ReportRow>[] = report.columns.map((c) => ({
    key: c.key,
    label: c.label,
    align: c.money || report.rows.some((r) => typeof r[c.key] === "number") ? "right" : "left",
    wrap: c.money ? false : undefined,
    render: (row) => {
      const value = row[c.key];
      if (value === null || value === undefined) return "–";
      if (typeof value === "number") return c.money ? centsToUSD(value) : value.toLocaleString("en-US");
      return value;
    },
  }));

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={report.rows}
      rowKey={(_, i) => String(i)}
      emptyMessage="Nothing to show for these filters."
    />
  );
}
