import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type WarehouseUserContext } from "@/lib/routeHelpers";
import { unassignUser } from "@/services/warehouseService";

export const DELETE = handle(async (_request, { params }: WarehouseUserContext) => {
    const session = await requireSession();
    const { id, userId } = await params;
    await unassignUser(id, userId, session);
    return ok(null);
});
