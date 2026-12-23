import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listUsers, createUser } from "@/services/userService";
import { createUserSchema, listUsersSchema } from "@/schemas/user";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listUsers(listUsersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createUser(createUserSchema.parse(await request.json()), session), 201);
});
