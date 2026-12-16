import { z } from "zod";

const cents = z.number().int().nonnegative();
const sku = z.string().trim().toUpperCase().min(1).max(40);
const barcode = z.string().trim().regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits");

export const createProductSchema = z.object({
    name: z.string().trim().min(1),
    categoryId: z.string().min(1),
    supplierId: z.string().min(1),
    sku: sku.optional(), // generated from the category's SKU prefix if left out
    barcode: barcode.nullable().optional(), // generated if left out; null means the product has no barcode
    costPrice: cents,
    sellingPrice: cents,
    description: z.string().trim().min(1).nullable().default(null),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
    .object({
        name: z.string().trim().min(1),
        categoryId: z.string().min(1),
        supplierId: z.string().min(1),
        sku,
        barcode: barcode.nullable(),
        costPrice: cents,
        sellingPrice: cents,
        description: z.string().trim().min(1).nullable(),
        isActive: z.boolean(),
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const PRODUCT_SORT_FIELDS = ["name", "sku", "costPrice", "sellingPrice", "createdAt"] as const;

export const listProductsSchema = z.object({
    search: z.string().trim().min(1).optional(),
    categoryId: z.string().optional(),
    supplierId: z.string().optional(),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    sortBy: z.enum(PRODUCT_SORT_FIELDS).default("name"),
    sortDir: z.enum(["asc", "desc"]).default("asc"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListProductsFilters = z.infer<typeof listProductsSchema>;