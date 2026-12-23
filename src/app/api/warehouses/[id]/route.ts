import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getWarehouse, updateWarehouse } from "@/services/warehouseService";
import { updateWarehouseSchema } from "@/schemas/warehouse";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getWarehouse(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateWarehouse(id, updateWarehouseSchema.parse(await request.json()), session);
    return ok(null);
});
