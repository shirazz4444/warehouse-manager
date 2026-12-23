import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { confirmOrder } from "@/services/salesOrderService";
import { confirmOrderSchema } from "@/schemas/salesOrder";

export const POST = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await confirmOrder(id, confirmOrderSchema.parse(await request.json()), session);
    return ok(null);
});
