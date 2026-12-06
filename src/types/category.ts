import { ID, ISODate } from "./common";

export type Category = {
    id: ID;
    name: string;
    description: string | null;
    createdAt: ISODate;
    updatedAt: ISODate;
};