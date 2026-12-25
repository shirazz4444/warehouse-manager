import { z } from "zod";

const paymentMethod = z.enum(["CASH", "CARD", "BANK_TRANSFER", "OTHER"]);

// used by staff marking an invoice as paid (and by the customer paying from the public invoice page if that were to be implemented)
export const payInvoiceSchema = z.object({
    paymentMethod,
    notes: z.string().trim().min(1).nullable().optional(),
});

export type PayInvoiceInput = z.infer<typeof payInvoiceSchema>;

export const listInvoicesSchema = z.object({
    search: z.string().trim().min(1).optional(), // invoice number
    status: z.enum(["DRAFT", "ISSUED", "PAID", "VOID"]).optional(),
    customerId: z.string().optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListInvoicesFilters = z.infer<typeof listInvoicesSchema>;