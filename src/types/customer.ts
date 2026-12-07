import { ID, ISODateTime } from "./common";

export type Customer = {
    id: ID;
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};
