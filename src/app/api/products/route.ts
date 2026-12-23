import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listProducts, createProduct } from "@/services/productService";
import { createProductSchema, listProductsSchema } from "@/schemas/product";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listProducts(listProductsSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createProduct(createProductSchema.parse(await request.json()), session), 201);
});
