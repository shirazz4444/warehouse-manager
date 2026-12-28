// src/app/api/dashboard/charts/route.ts
import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { getDashboardCharts } from "@/services/dashboardService";
import { dashboardChartsSchema } from "@/schemas/dashboard";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await getDashboardCharts(dashboardChartsSchema.parse(queryOf(request)), session));
});
