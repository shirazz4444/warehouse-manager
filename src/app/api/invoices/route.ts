import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listInvoices } from "@/services/invoiceService";
import { listInvoicesSchema } from "@/schemas/invoice";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listInvoices(listInvoicesSchema.parse(queryOf(request)), session));
});
