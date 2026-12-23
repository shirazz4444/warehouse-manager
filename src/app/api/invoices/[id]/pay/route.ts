import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { markInvoicePaid } from "@/services/invoiceService";
import { payInvoiceSchema } from "@/schemas/invoice";

export const POST = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await markInvoicePaid(id, payInvoiceSchema.parse(await request.json()), session);
    return ok(null);
});
