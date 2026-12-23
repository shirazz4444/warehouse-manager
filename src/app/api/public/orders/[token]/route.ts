import { handle, ok } from "@/lib/apiResponse";
import { type TokenContext } from "@/lib/routeHelpers";
import { getOrderByToken } from "@/services/salesOrderService";

export const GET = handle(async (_request, { params }: TokenContext) => {
    const { token } = await params;
    return ok(await getOrderByToken(token));
});
