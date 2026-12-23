import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { setUserActive } from "@/services/userService";
import { setActiveSchema } from "@/schemas/user";

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    const { active } = setActiveSchema.parse(await request.json());
    await setUserActive(id, active, session);
    return ok(null);
});
