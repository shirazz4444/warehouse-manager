/**
 * identification and contact information for a customer
 */
export type Customer = {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
    createdAt: string;
    updatedAt: string;
};
