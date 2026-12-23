import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listInventory } from "@/services/stockService";
import { listInventorySchema } from "@/schemas/stock";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listInventory(listInventorySchema.parse(queryOf(request)), session));
});
