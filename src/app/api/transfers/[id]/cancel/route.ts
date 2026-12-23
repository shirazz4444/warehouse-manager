import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { cancelTransfer } from "@/services/stockTransferService";

export const POST = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await cancelTransfer(id, session);
    return ok(null);
});
