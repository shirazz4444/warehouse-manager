import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listStockTransactions } from "@/services/stockService";
import { listStockTransactionsSchema } from "@/schemas/stock";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listStockTransactions(listStockTransactionsSchema.parse(queryOf(request)), session));
});
