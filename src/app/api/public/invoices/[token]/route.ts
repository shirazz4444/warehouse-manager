import { handle, ok } from "@/lib/apiResponse";
import { type TokenContext } from "@/lib/routeHelpers";
import { getInvoiceByToken } from "@/services/invoiceService";

export const GET = handle(async (_request, { params }: TokenContext) => {
    const { token } = await params;
    return ok(await getInvoiceByToken(token));
});
