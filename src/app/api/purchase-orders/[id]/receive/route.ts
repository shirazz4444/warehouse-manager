import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { receivePurchaseOrder } from "@/services/purchaseOrderService";

export const POST = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await receivePurchaseOrder(id, session);
    return ok(null);
});
