import { z } from "zod";

const roleSchema = z.enum(["ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_STAFF", "SALES_STAFF"]);

export const createUserSchema = z.object({
    fullName: z.string().trim().min(1),
    email: z.email(),
    phone: z.string().trim().min(1).nullable().default(null),
    role: roleSchema,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
    .object({
        fullName: z.string().trim().min(1),
        email: z.email(),
        phone: z.string().trim().min(1).nullable(),
        role: roleSchema,
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersSchema = z.object({
    search: z.string().trim().min(1).optional(),
    role: roleSchema.optional(),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListUsersFilters = z.infer<typeof listUsersSchema>;

export const setActiveSchema = z.object({
    active: z.boolean(),
});