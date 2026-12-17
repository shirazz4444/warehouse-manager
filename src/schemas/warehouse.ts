import { z } from "zod";

export const createWarehouseSchema = z.object({
    name: z.string().trim().min(1),
    address: z.string().trim().min(1),
});

export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;

export const updateWarehouseSchema = createWarehouseSchema
    .extend({ isActive: z.boolean() })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;

export const listWarehousesSchema = z.object({
    search: z.string().trim().min(1).optional(),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListWarehousesFilters = z.infer<typeof listWarehousesSchema>;

export const assignUserSchema = z.object({
    userId: z.string().min(1),
});

export type AssignUserInput = z.infer<typeof assignUserSchema>;