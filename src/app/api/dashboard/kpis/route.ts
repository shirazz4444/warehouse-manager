// src/app/api/dashboard/kpis/route.ts
import { handle, ok } from "@/lib/apiResponse";
import { requireSession } from "@/lib/routeHelpers";
import { getDashboardKpis } from "@/services/dashboardService";

export const GET = handle(async () => {
    const session = await requireSession();
    return ok(await getDashboardKpis(session));
});
