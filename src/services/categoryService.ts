import { db } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { assertRole, likePattern } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { CreateCategoryInput, ListCategoriesFilters, UpdateCategoryInput } from "@/schemas/category";

function toCategory(c: { id: string; name: string; description: string | null; skuPrefix: string; createdAt: Date }) {
    return {
        id: c.id,
        name: c.name,
        description: c.description,
        skuPrefix: c.skuPrefix,
        createdAt: c.createdAt,
    };
}

// #region READ OPERATIONS

// reading is open to every logged-in role, since product forms and filters need the category list
// not paginated, because the list of categories is short and the product forms need all of it
export async function listCategories(filters: ListCategoriesFilters, session: Session) {
    void session;

    let query = db.orm.public.Category.where({});
    if (filters.search) {
        const pattern = likePattern(filters.search);
        query = query.where((c) => or(c.name.ilike(pattern), c.skuPrefix.ilike(pattern)));
    }

    const rows = await query.orderBy([(c) => c.name.asc(), (c) => c.id.asc()]).all();

    const items = await Promise.all(
        rows.map(async (c) => {
            const { total } = await db.orm.public.Product
                .where({ categoryId: c.id })
                .aggregate((a) => ({ total: a.count() }));
            return { ...toCategory(c), productCount: total };
        })
    );
    return { items };
}

export async function getCategory(categoryId: string, session: Session) {
    void session;

    const category = await db.orm.public.Category.where({ id: categoryId }).first();
    if (!category) throw new NotFoundError("Category not found");

    const { total } = await db.orm.public.Product
        .where({ categoryId })
        .aggregate((a) => ({ total: a.count() }));

    return { ...toCategory(category), productCount: total };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createCategory(input: CreateCategoryInput, session: Session) {
    assertRole(session, "ADMIN");

    return db.transaction(async (tx) => {
        const nameTaken = await tx.orm.public.Category.where({ name: input.name }).first();
        if (nameTaken) throw new ConflictError("A category with this name already exists");

        const prefixTaken = await tx.orm.public.Category.where({ skuPrefix: input.skuPrefix }).first();
        if (prefixTaken) throw new ConflictError("A category with this SKU prefix already exists");

        const category = await tx.orm.public.Category.create({
            name: input.name,
            description: input.description,
            skuPrefix: input.skuPrefix,
        });
        return { id: category.id };
    });
}

// changing the SKU prefix only affects products created afterwards; existing SKUs are never rewritten
export async function updateCategory(categoryId: string, input: UpdateCategoryInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const category = await tx.orm.public.Category.where({ id: categoryId }).first();
        if (!category) throw new NotFoundError("Category not found");

        if (input.name !== undefined && input.name !== category.name) {
            const taken = await tx.orm.public.Category.where({ name: input.name }).first();
            if (taken) throw new ConflictError("A category with this name already exists");
        }

        if (input.skuPrefix !== undefined && input.skuPrefix !== category.skuPrefix) {
            const taken = await tx.orm.public.Category.where({ skuPrefix: input.skuPrefix }).first();
            if (taken) throw new ConflictError("A category with this SKU prefix already exists");
        }

        await tx.orm.public.Category.where({ id: categoryId }).update(input);
    });
}

export async function deleteCategory(categoryId: string, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const category = await tx.orm.public.Category.where({ id: categoryId }).first();
        if (!category) throw new NotFoundError("Category not found");

        const { total } = await tx.orm.public.Product
            .where({ categoryId })
            .aggregate((a) => ({ total: a.count() }));
        if (total > 0) {
            throw new ConflictError(`Cannot delete: ${total} product(s) belong to this category. Move or delete them first`);
        }

        await tx.orm.public.Category.where({ id: categoryId }).deleteAll();
    });
}

// #endregion WRITE OPERATIONS