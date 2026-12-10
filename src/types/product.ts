import { ID, ISODateTime } from "./common";
/**
 * unless otherwise noted:
 * money values are in total cents (e.g. 2000 = $20.00)
 * dates/timestamps use ISO 8601 date-time
 */

/**
 * describes a type of product (e.g. roasted salted cashews)
 * NOT an individual unit of a single product (e.g. a single bag of roasted salted cashews)
 */
export type Product = {
    id: ID;
    name: string;
    categoryId: ID;
    supplierId: ID;
    // multiple physical units of an identical product will have the exact same SKU and barcode but no two different products should ever have the same SKU or barcode.
    sku: string; // essentially a unique ID that also describes the product. e.g. TSH-WHT-XL-PLY is a white t-shirt in size XL made of polyester. this example is not necessarily the SKU format being used.
    barcode: string | null; // aka upc number; optional as not all products have a barcode
    costPrice: number; // how much it costs per unit to stock this product
    sellingPrice: number; // how much it is sold for per unit
    description: string | null;
    imageUrl: string | null; // a URL to an image of the product
    isActive: boolean;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};