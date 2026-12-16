import { z } from "zod";

// matches the category skuPrefix format check in the contract
const skuPrefixSchema = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,5}$/, "SKU prefix must be 2 to 5 letters");

export const createCategorySchema = z.object({
    name: z.string().trim().min(1),
    description: z.string().trim().min(1).nullable().default(null),
    skuPrefix: skuPrefixSchema,
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
    .object({
        name: z.string().trim().min(1),
        description: z.string().trim().min(1).nullable(),
        skuPrefix: skuPrefixSchema,
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const listCategoriesSchema = z.object({
    search: z.string().trim().min(1).optional(),
});

export type ListCategoriesFilters = z.infer<typeof listCategoriesSchema>;