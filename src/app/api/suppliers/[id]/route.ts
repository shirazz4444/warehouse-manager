import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getSupplier, updateSupplier } from "@/services/supplierService";
import { updateSupplierSchema } from "@/schemas/supplier";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getSupplier(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateSupplier(id, updateSupplierSchema.parse(await request.json()), session);
    return ok(null);
});
