import { ID, ISODate } from "./common";

export type Warehouse = {
    id: ID;
    name: string; // e.g Warehouse 11 or West Produce Distributor
    address: string;
    isActive: boolean;
    createdAt: ISODate;
    updatedAt: ISODate;
};