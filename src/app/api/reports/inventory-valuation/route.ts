import { handle } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { reportResponse } from "@/lib/csv";
import { getInventoryValuationReport } from "@/services/reportService";
import { stockReportSchema } from "@/schemas/report";

export const GET = handle(async (request) => {
    const session = await requireSession();
    const filters = stockReportSchema.parse(queryOf(request));
    return reportResponse(await getInventoryValuationReport(filters, session), filters.format, "inventory-valuation");
});
