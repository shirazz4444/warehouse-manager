import { handle, ok } from "@/lib/apiResponse";
import { placeOrder } from "@/services/salesOrderService";
import { placeOrderSchema } from "@/schemas/salesOrder";

export const POST = handle(async (request) => {
    return ok(await placeOrder(placeOrderSchema.parse(await request.json())), 201);
});
