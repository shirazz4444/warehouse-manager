/**
 * identification and contact information for a supplier
 * suppliers are who we purchase products from to stock the warehouses
 */
export type Supplier = {
    id: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    address: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
};