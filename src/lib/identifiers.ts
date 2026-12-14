import { randomBytes, randomInt } from "crypto";
import { today } from "@/lib/dates";

// all numbers and uppercase letters, excluding characters that can be confused with one another (e.g. 1 and I)
export const UNAMBIGUOUS_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const SUFFIX_LENGTH = 6;

// purchase order, sales order, stock transfer, and invoice
export type DocumentPrefix = "PO" | "SO" | "TRF" | "INV";

/**
 * generates a document number
 * used for purchase orders, sales orders, stock transfers, and invoices
 * format: prefix, then today's date, then a random 6 character suffix
 * example: INV-20261214-K7Q2M9
 */
export function generateDocumentNumber(prefix: DocumentPrefix): string {
    const date = today().replace(/-/g, "");
    const suffix = Array.from({ length: SUFFIX_LENGTH }, () => UNAMBIGUOUS_CHARS[randomInt(UNAMBIGUOUS_CHARS.length)]).join("");
    return `${prefix}-${date}-${suffix}`;
}

/**
 * generates a random 16-character token
 * used for sales orders and invoices
 */
export function generateToken(): string {
    return randomBytes(16).toString("hex");
}

// TODO: sku generator, barcode generator

/**
 * TODO
 * this should automatically generate SKUs based on product attributes
 * how do i go about this? i have no idea let's think about it later
 * 
 */