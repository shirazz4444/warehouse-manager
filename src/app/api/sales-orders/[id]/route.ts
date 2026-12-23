import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getOrder, updateOrder } from "@/services/salesOrderService";
import { updateOrderSchema } from "@/schemas/salesOrder";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getOrder(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateOrder(id, updateOrderSchema.parse(await request.json()), session);
    return ok(null);
});
