import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listTransfers, createTransfer } from "@/services/stockTransferService";
import { createTransferSchema, listTransfersSchema } from "@/schemas/stockTransfer";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listTransfers(listTransfersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createTransfer(createTransferSchema.parse(await request.json()), session), 201);
});
