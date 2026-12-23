import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listWarehouses, createWarehouse } from "@/services/warehouseService";
import { createWarehouseSchema, listWarehousesSchema } from "@/schemas/warehouse";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listWarehouses(listWarehousesSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createWarehouse(createWarehouseSchema.parse(await request.json()), session), 201);
});
