import { z } from "zod";

const itemsSchema = z
    .array(
        z.object({
            productId: z.string().min(1),
            quantity: z.number().int().positive(),
        })
    )
    .min(1, "Add at least one product")
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "Each product can only appear once");

export const createTransferSchema = z
    .object({
        sourceWarehouseId: z.string().min(1),
        destinationWarehouseId: z.string().min(1),
        items: itemsSchema,
        notes: z.string().trim().min(1).nullable().default(null),
    })
    .refine((v) => v.sourceWarehouseId !== v.destinationWarehouseId, {
        message: "The source and destination must be different warehouses",
        path: ["destinationWarehouseId"],
    });

export type CreateTransferInput = z.infer<typeof createTransferSchema>;

// only a draft transfer can be edited, and its source can't change (create a new transfer instead)
export const updateTransferSchema = z
    .object({
        destinationWarehouseId: z.string().min(1),
        items: itemsSchema,
        notes: z.string().trim().min(1).nullable(),
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateTransferInput = z.infer<typeof updateTransferSchema>;

export const listTransfersSchema = z.object({
    search: z.string().trim().min(1).optional(),
    status: z.enum(["DRAFT", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
    warehouseId: z.string().optional(), // matches transfers where it's either the source or the destination
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListTransfersFilters = z.infer<typeof listTransfersSchema>;