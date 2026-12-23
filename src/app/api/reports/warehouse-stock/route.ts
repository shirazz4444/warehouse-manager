import { handle } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { reportResponse } from "@/lib/csv";
import { getWarehouseStockReport } from "@/services/reportService";
import { stockReportSchema } from "@/schemas/report";

export const GET = handle(async (request) => {
    const session = await requireSession();
    const filters = stockReportSchema.parse(queryOf(request));
    return reportResponse(await getWarehouseStockReport(filters, session), filters.format, "warehouse-stock");
});
