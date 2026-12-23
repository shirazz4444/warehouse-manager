import { handle, ok } from "@/lib/apiResponse";
import { requireSession } from "@/lib/routeHelpers";
import { adjustStock } from "@/services/stockService";
import { stockAdjustmentSchema } from "@/schemas/stock";

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await adjustStock(stockAdjustmentSchema.parse(await request.json()), session), 201);
});
