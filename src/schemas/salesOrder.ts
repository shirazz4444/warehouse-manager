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

// what a customer submits on the public order page (no login)
// NOTE: public routes were cut from this project, so this and PlaceOrderInput go unused
export const placeOrderSchema = z.object({
    customer: z.object({
        name: z.string().trim().min(1),
        email: z.email(),
        phone: z.string().trim().min(1).nullable().default(null),
        address: z.string().trim().min(1).nullable().default(null),
    }),
    items: itemsSchema,
    notes: z.string().trim().min(1).nullable().default(null),
});

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

// what staff submit to create an order for an existing customer
export const createOrderSchema = z.object({
    customerId: z.string().min(1),
    items: itemsSchema,
    discountRate: rate.default(0),
    notes: z.string().trim().min(1).nullable().default(null),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

// only a pending order can be edited
export const updateOrderSchema = z
    .object({
        items: itemsSchema,
        discountRate: rate,
        notes: z.string().trim().min(1).nullable(),
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const confirmOrderSchema = z.object({
    warehouseId: z.string().min(1),
});

export type ConfirmOrderInput = z.infer<typeof confirmOrderSchema>;

export const listOrdersSchema = z.object({
    search: z.string().trim().min(1).optional(), // order number
    status: z.enum(["PENDING", "CONFIRMED", "FULFILLED", "CANCELLED"]).optional(),
    customerId: z.string().optional(),
    warehouseId: z.string().optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListOrdersFilters = z.infer<typeof listOrdersSchema>;