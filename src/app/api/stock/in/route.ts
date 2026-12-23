import { handle, ok } from "@/lib/apiResponse";
import { requireSession } from "@/lib/routeHelpers";
import { stockIn } from "@/services/stockService";
import { stockOperationSchema } from "@/schemas/stock";

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await stockIn(stockOperationSchema.parse(await request.json()), session), 201);
});
