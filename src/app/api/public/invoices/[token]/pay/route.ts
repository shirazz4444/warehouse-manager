import { handle, ok } from "@/lib/apiResponse";
import { type TokenContext } from "@/lib/routeHelpers";
import { payInvoiceByToken } from "@/services/invoiceService";
import { payInvoiceSchema } from "@/schemas/invoice";

export const POST = handle(async (request, { params }: TokenContext) => {
    const { token } = await params;
    await payInvoiceByToken(token, payInvoiceSchema.parse(await request.json()));
    return ok(null);
});
