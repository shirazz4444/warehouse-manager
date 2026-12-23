import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listCustomers, createCustomer } from "@/services/customerService";
import { createCustomerSchema, listCustomersSchema } from "@/schemas/customer";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listCustomers(listCustomersSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createCustomer(createCustomerSchema.parse(await request.json()), session), 201);
});
