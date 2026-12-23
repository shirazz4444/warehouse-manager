import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listSuppliers, createSupplier } from "@/services/supplierService";
import { createSupplierSchema, listSuppliersSchema } from "@/schemas/supplier";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listSuppliers(listSuppliersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createSupplier(createSupplierSchema.parse(await request.json()), session), 201);
});
