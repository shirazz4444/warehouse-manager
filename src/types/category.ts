import { ID, ISODateTime } from "./common";

export type Category = {
    id: ID;
    name: string;
    description: string | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};