import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getPurchaseOrder, updatePurchaseOrder } from "@/services/purchaseOrderService";
import { updatePurchaseOrderSchema } from "@/schemas/purchaseOrder";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getPurchaseOrder(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updatePurchaseOrder(id, updatePurchaseOrderSchema.parse(await request.json()), session);
    return ok(null);
});
