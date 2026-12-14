/**
 * all products fall into a category
 */
export type Category = {
    id: string;
    name: string;
    description: string | null;
    skuPrefix: string;
    createdAt: string;
    updatedAt: string;
};