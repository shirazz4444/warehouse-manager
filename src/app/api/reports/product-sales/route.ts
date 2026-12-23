import { handle } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { reportResponse } from "@/lib/csv";
import { getProductSalesReport } from "@/services/reportService";
import { periodReportSchema } from "@/schemas/report";

export const GET = handle(async (request) => {
    const session = await requireSession();
    const filters = periodReportSchema.parse(queryOf(request));
    return reportResponse(await getProductSalesReport(filters, session), filters.format, "product-sales");
});
