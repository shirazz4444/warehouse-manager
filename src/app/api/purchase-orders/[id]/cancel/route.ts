import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { cancelPurchaseOrder } from "@/services/purchaseOrderService";

export const POST = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await cancelPurchaseOrder(id, session);
    return ok(null);
});
