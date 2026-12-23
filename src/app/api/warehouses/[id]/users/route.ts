import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { assignUser } from "@/services/warehouseService";
import { assignUserSchema } from "@/schemas/warehouse";

export const POST = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await assignUser(id, assignUserSchema.parse(await request.json()), session);
    return ok(null, 201);
});
