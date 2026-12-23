import { handle, ok } from "@/lib/apiResponse";
import { queryOf, requireSession } from "@/lib/routeHelpers";
import { listCategories, createCategory } from "@/services/categoryService";
import { createCategorySchema, listCategoriesSchema } from "@/schemas/category";

export const GET = handle(async (request) => {
    const session = await requireSession();
    return ok(await listCategories(listCategoriesSchema.parse(queryOf(request)), session));
});

export const POST = handle(async (request) => {
    const session = await requireSession();
    return ok(await createCategory(createCategorySchema.parse(await request.json()), session), 201);
});
