import { ZodError } from "zod";
import { Download } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import TabNav from "@/components/ui/TabNav";
import { buttonClass } from "@/components/ui/Button";
import ReportFilters from "@/components/reports/ReportFilters";
import ReportSummary from "@/components/reports/ReportSummary";
import ReportTable from "@/components/reports/ReportTable";
import { REPORTS, type ReportConfig } from "@/components/reports/reportConfig";
import { BadRequestError, NotFoundError } from "@/lib/apiResponse";
import type { Report } from "@/lib/csv";
import { flattenParams, type SearchParams } from "@/lib/pageParams";
import { periodReportSchema, stockReportSchema } from "@/schemas/report";
import { requireRole, type Session } from "@/services/authService";
import {
  getInventoryValuationReport,
  getLowStockReport,
  getMonthlyReport,
  getProductSalesReport,
  getSupplierPurchaseReport,
  getWarehouseStockReport,
} from "@/services/reportService";
import { listWarehouses } from "@/services/warehouseService";

async function runReport(config: ReportConfig, input: Record<string, string>, session: Session): Promise<Report> {
  const stock = stockReportSchema.parse({ warehouseId: input.warehouseId });
  const period = periodReportSchema.parse({
    startDate: input.startDate,
    endDate: input.endDate,
    warehouseId: input.warehouseId,
  });

  switch (config.slug) {
    case "inventory-valuation":
      return getInventoryValuationReport(stock, session);
    case "low-stock":
      return getLowStockReport(stock, session);
    case "warehouse-stock":
      return getWarehouseStockReport(stock, session);
    case "product-sales":
      return getProductSalesReport(period, session);
    case "supplier-purchases":
      return getSupplierPurchaseReport(period, session);
    case "monthly":
      return getMonthlyReport(period, session);
  }
}

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const input = flattenParams(await searchParams);
  const config = REPORTS.find((r) => r.slug === input.report) ?? REPORTS[0];

  const warehouses = await listWarehouses({ page: 1, limit: 100 }, session);

  // bad filters (an end date before the start date, a missing warehouse) show a message instead of failing the page
  let report: Report | null = null;
  let problem: string | null = null;
  try {
    report = await runReport(config, input, session);
  } catch (e) {
    if (e instanceof BadRequestError || e instanceof NotFoundError) problem = e.message;
    else if (e instanceof ZodError) problem = "One of the filters isn't valid. Check the dates and try again.";
    else throw e;
  }

  const csvParams = new URLSearchParams({ format: "csv" });
  if (input.warehouseId) csvParams.set("warehouseId", input.warehouseId);
  if (config.kind === "period") {
    if (input.startDate) csvParams.set("startDate", input.startDate);
    if (input.endDate) csvParams.set("endDate", input.endDate);
  }
  // the summary always reports the dates that were actually used, including the defaults
  const usedStart = typeof report?.summary.startDate === "string" ? report.summary.startDate : (input.startDate ?? "");
  const usedEnd = typeof report?.summary.endDate === "string" ? report.summary.endDate : (input.endDate ?? "");

  return (
    <div className="content">
      <h1 className="text-2xl font-semibold">Reports</h1>

      <TabNav
        label="Reports"
        items={REPORTS.map((r) => ({
          href: `/reports?report=${r.slug}`,
          label: r.label,
          active: r.slug === config.slug,
        }))}
      />

      <Card title={config.label}>
        <div className="flex flex-col gap-4">
          <p className="text-muted-foreground">{config.description}</p>
          <ReportFilters
            config={config}
            startDate={usedStart}
            endDate={usedEnd}
            warehouseId={input.warehouseId ?? ""}
            warehouses={warehouses.items.map((w) => ({ id: w.id, name: w.name }))}
          />
        </div>
      </Card>

      {problem && <Alert>{problem}</Alert>}

      {report && (
        <>
          <ReportSummary config={config} report={report} />

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Results</h2>
              <a
                href={`/api/reports/${config.slug}?${csvParams.toString()}`}
                className={buttonClass("secondary", "", "sm")}
              >
                <Download size={16} aria-hidden="true" />
                Export CSV
              </a>
            </div>
            <ReportTable caption={config.label} report={report} />
          </Card>
        </>
      )}
    </div>
  );
}
