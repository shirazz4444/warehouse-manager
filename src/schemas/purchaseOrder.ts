import { z } from "zod";

const rate = z.number().min(0).max(1); // a decimal fraction, e.g. 0.07 = 7%

const itemsSchema = z
    .array(
        z.object({
            productId: z.string().min(1),
            quantity: z.number().int().positive(),
        })
    )
    .min(1, "Add at least one product")
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "Each product can only appear once");

export const createPurchaseOrderSchema = z.object({
    supplierId: z.string().min(1),
    warehouseId: z.string().min(1),
    items: itemsSchema,
    taxRate: rate.default(0),
    discountRate: rate.default(0),
    notes: z.string().trim().min(1).nullable().default(null),
    expectedAt: z.iso.date().nullable().default(null),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;

// only a draft can be edited; changing the supplier means providing the items again
export const updatePurchaseOrderSchema = z
    .object({
        supplierId: z.string().min(1),
        warehouseId: z.string().min(1),
        items: itemsSchema,
        taxRate: rate,
        discountRate: rate,
        notes: z.string().trim().min(1).nullable(),
        expectedAt: z.iso.date().nullable(),
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;

export const listPurchaseOrdersSchema = z.object({
    search: z.string().trim().min(1).optional(), // order number
    status: z.enum(["DRAFT", "PENDING", "APPROVED", "RECEIVED", "CANCELLED"]).optional(),
    supplierId: z.string().optional(),
    warehouseId: z.string().optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListPurchaseOrdersFilters = z.infer<typeof listPurchaseOrdersSchema>;