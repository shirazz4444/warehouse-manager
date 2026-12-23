import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getTransfer, updateTransfer } from "@/services/stockTransferService";
import { updateTransferSchema } from "@/schemas/stockTransfer";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getTransfer(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateTransfer(id, updateTransferSchema.parse(await request.json()), session);
    return ok(null);
});
