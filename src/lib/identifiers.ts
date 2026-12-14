import { randomBytes, randomInt } from "crypto";
import { today } from "@/lib/dates";

// all numbers and uppercase letters, excluding characters that can be confused with one another (e.g. 1 and I)
export const UNAMBIGUOUS_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// random string of the given length, comprised only of UNAMBIGUOUS_CHARS
function randomSuffix(length: number): string {
    return Array.from({ length }, () => UNAMBIGUOUS_CHARS[randomInt(UNAMBIGUOUS_CHARS.length)]).join("");
}

// purchase order, sales order, stock transfer, and invoice
export type DocumentPrefix = "PO" | "SO" | "TRF" | "INV";

/**
 * generates a document number
 * used for purchase orders, sales orders, stock transfers, and invoices
 * format: prefix, then today's date, then a random 6 character suffix
 * example: INV-20261214-K7Q2M9 (invoice from december 14, 2026)
 */
export function generateDocumentNumber(prefix: DocumentPrefix): string {
    return `${prefix}-${today().replace(/-/g, "")}-${randomSuffix(6)}`;
}

/**
 * generates a random 16-character token
 * used for sales orders and invoices
 */
export function generateToken(): string {
    return randomBytes(16).toString("hex");
}

/**
 * generates an SKU (for a product)
 * format: the category's skuPrefix followed by a random 6 character suffix
 * example: ELEC-AD4JKL (a certain electronics product)
 */
export function generateSku({ skuPrefix }: { skuPrefix: string }): string {
    return `${skuPrefix}-${randomSuffix(6)}`;
}

// TODO: barcode generator