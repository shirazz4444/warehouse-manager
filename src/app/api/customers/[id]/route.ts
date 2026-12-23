import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getCustomer, updateCustomer } from "@/services/customerService";
import { updateCustomerSchema } from "@/schemas/customer";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getCustomer(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateCustomer(id, updateCustomerSchema.parse(await request.json()), session);
    return ok(null);
});
