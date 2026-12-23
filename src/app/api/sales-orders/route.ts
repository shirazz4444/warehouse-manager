import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listOrders, createOrder } from "@/services/salesOrderService";
import { createOrderSchema, listOrdersSchema } from "@/schemas/salesOrder";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listOrders(listOrdersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createOrder(createOrderSchema.parse(await request.json()), session), 201);
});
