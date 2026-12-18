// all money values are integer cents (e.g. $10.00 = 1000); rates are decimal fractions (e.g. 0.07 = 7%)
type TotalInput = {
    items: { unitPrice: number; quantity: number }[];
    taxRate: number;
    discountRate: number;
};

// rounding for when a money calculation results in a decimal (since money is stored as integer cents only)
const roundUp = (n: number) => Math.ceil(Number(n.toFixed(6)));
const roundDown = (n: number) => Math.floor(Number(n.toFixed(6)));

/**
 * used to calculate subtotal, taxAmount, discountAmount, and total for purchase orders and sales orders
 * invoices do not use this function and instead directly copy data from their associated sales order
 */
export function calculateTotal({ items, taxRate, discountRate }: TotalInput) {
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const discountAmount = roundDown(subtotal * discountRate);
    const taxAmount = roundUp((subtotal - discountAmount) * taxRate);
    const total = subtotal + taxAmount - discountAmount;

    return { subtotal, taxAmount, discountAmount, total };
}