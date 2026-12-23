import { handle } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { reportResponse } from "@/lib/csv";
import { getMonthlyReport } from "@/services/reportService";
import { periodReportSchema } from "@/schemas/report";

export const GET = handle(async (request) => {
    const session = await requireSession();
    const filters = periodReportSchema.parse(queryOf(request));
    return reportResponse(await getMonthlyReport(filters, session), filters.format, "monthly-sales-purchases");
});
