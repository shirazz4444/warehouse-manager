import { handle, ok } from "@/lib/apiResponse";
import { login } from "@/services/authService";
import { loginSchema } from "@/schemas/auth";

export const POST = handle(async (request) => {
    const { email, password } = loginSchema.parse(await request.json());
    return ok(await login(email, password));
});
