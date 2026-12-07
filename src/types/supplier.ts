import type { ID, ISODateTime } from './common';

export type Supplier = {
    id: ID;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    address: string;
    isActive: boolean;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};