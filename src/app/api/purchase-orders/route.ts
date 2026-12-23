import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listPurchaseOrders, createPurchaseOrder } from "@/services/purchaseOrderService";
import { createPurchaseOrderSchema, listPurchaseOrdersSchema } from "@/schemas/purchaseOrder";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listPurchaseOrders(listPurchaseOrdersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createPurchaseOrder(createPurchaseOrderSchema.parse(await request.json()), session), 201);
});
