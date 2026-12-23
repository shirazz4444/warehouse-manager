import { handle, ok } from "@/lib/apiResponse";
import { requireSession } from "@/lib/routeHelpers";
import { changeOwnPassword } from "@/services/authService";
import { changePasswordSchema } from "@/schemas/password";

export const POST = handle(async (request) => {
    const session = await requireSession();
    await changeOwnPassword(changePasswordSchema.parse(await request.json()), session);
    return ok(null);
});
