import { randomBytes, randomInt } from "crypto";
import { today } from "@/lib/dates";
import { UNAMBIGUOUS_CHARS_UPPERCASE } from "./noLookalikes";

// random string of the given length, comprised only of UNAMBIGUOUS_CHARS_UPPERCASE
function randomSuffix(length: number): string {
    return Array.from({ length }, () => UNAMBIGUOUS_CHARS_UPPERCASE[randomInt(UNAMBIGUOUS_CHARS_UPPERCASE.length)]).join("");
}

// purchase order, sales order, stock transfer, and invoice
export type DocumentPrefix = "PO" | "SO" | "TRF" | "INV";

/*
 * generates a document number
 * used for purchase orders, sales orders, stock transfers, and invoices
 * format: prefix, then today's date, then a random 6 character suffix
 * example: INV-20261214-K7Q2M9 (invoice from december 14, 2026)
 */
export function generateDocumentNumber(prefix: DocumentPrefix): string {
    return `${prefix}-${today().replace(/-/g, "")}-${randomSuffix(6)}`;
}

/*
 * generates a random 16-character token
 * used for sales orders and invoices
 */
export function generateToken(): string {
    return randomBytes(16).toString("hex");
}

/*
 * generates an SKU (for a product)
 * format: the category's skuPrefix followed by a random 6 character suffix
 * example: ELEC-AD4JKL (a certain electronics product)
 */
export function generateSku({ skuPrefix }: { skuPrefix: string }): string {
    return `${skuPrefix}-${randomSuffix(6)}`;
}

/*
 * generates a random UPC-A barcode number
 * format: 11 random digits followed by a check digit (12 digits total)
 * generated barcodes are not registered with GS1, which means they do not actually identify or retrieve their associated product
 * as a result, the generated barcodes are functionally dummies and don't really do anything
 */
export function generateBarcode(): string {
    const digits = Array.from({ length: 11 }, () => randomInt(10));

    const sum = digits.reduce((total, d, i) => total + (i % 2 === 0 ? d * 3 : d), 0);
    const checkDigit = (10 - (sum % 10)) % 10;

    return [...digits, checkDigit].join("");
}

// generates values until one isn't taken
export async function generateUnique(
    generate: () => string,
    isTaken: (value: string) => Promise<boolean>
): Promise<string> {
    for (let i = 0; i < 5; i++) {
        const value = generate();
        if (!(await isTaken(value))) return value;
    }
    throw new Error("Could not generate a unique identifier");
}