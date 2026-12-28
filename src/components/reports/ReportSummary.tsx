import KpiCard from "@/components/ui/KpiCard";
import { centsToUSD } from "@/lib/format";
import type { Report } from "@/lib/csv";
import type { ReportConfig } from "@/components/reports/reportConfig";

type Props = {
  config: ReportConfig;
  report: Report;
};

export default function ReportSummary({ config, report }: Props) {
  const facts = [
    report.summary.warehouse,
    report.summary.startDate && report.summary.endDate ? `${report.summary.startDate} to ${report.summary.endDate}` : null,
    report.summary.basis,
  ].filter((f): f is string => typeof f === "string" && f !== "");

  return (
    <div className="flex flex-col gap-3">
      {facts.length > 0 && <p className="text-sm text-muted-foreground">{facts.join(" · ")}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {config.summary.map((field) => {
          const value = report.summary[field.key];
          const shown =
            typeof value === "number"
              ? field.money
                ? centsToUSD(value)
                : value.toLocaleString("en-US")
              : (value ?? "–");
          return <KpiCard key={field.key} label={field.label} value={shown} />;
        })}
      </div>
    </div>
  );
}
