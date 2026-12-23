import { handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { getCategory, updateCategory, deleteCategory } from "@/services/categoryService";
import { updateCategorySchema } from "@/schemas/category";

export const GET = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    return ok(await getCategory(id, session));
});

export const PATCH = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await updateCategory(id, updateCategorySchema.parse(await request.json()), session);
    return ok(null);
});

export const DELETE = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await deleteCategory(id, session);
    return ok(null);
});
