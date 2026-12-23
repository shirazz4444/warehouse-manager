import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getUser, updateUser } from "@/services/userService";
import { updateUserSchema } from "@/schemas/user";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getUser(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateUser(id, updateUserSchema.parse(await request.json()), session);
    return ok(null);
});
