import { handle, ok } from "@/lib/apiResponse";
import { requireSession } from "@/lib/routeHelpers";
import { setMinimumStock } from "@/services/stockService";
import { setMinimumStockSchema } from "@/schemas/stock";

export const PUT = handle(async (request) => {
    const session = await requireSession();
    await setMinimumStock(setMinimumStockSchema.parse(await request.json()), session);
    return ok(null);
});
