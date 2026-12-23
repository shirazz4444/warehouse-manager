import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getProduct, updateProduct, deleteProduct } from "@/services/productService";
import { updateProductSchema } from "@/schemas/product";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getProduct(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateProduct(id, updateProductSchema.parse(await request.json()), session);
    return ok(null);
});

export const DELETE = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await deleteProduct(id, session);
    return ok(null);
});
