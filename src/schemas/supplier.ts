import { z } from "zod";

export const createSupplierSchema = z.object({
    companyName: z.string().trim().min(1),
    contactPerson: z.string().trim().min(1),
    email: z.email(),
    phone: z.string().trim().min(1),
    address: z.string().trim().min(1),
});

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;

export const updateSupplierSchema = createSupplierSchema
    .extend({ isActive: z.boolean() })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;

export const listSuppliersSchema = z.object({
    search: z.string().trim().min(1).optional(),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListSuppliersFilters = z.infer<typeof listSuppliersSchema>;