import { ID, ISODate } from "./common";
import { Category } from "./category";

// this type describes a type of product (e.g. roasted salted cashews), NOT an individual unit of a single product (e.g. a single bag of roasted salted cashews)
export type Product = {
    id: ID;
    name: string;
    // multiple physical units of an identical product will have the exact same SKU and barcode but no two different products should ever have the same SKU or barcode.
    sku: string; // essentially a unique ID that also describes the product. e.g. TSH-WHT-XL-PLY is a white t-shirt in size XL made of polyester. this example is not necessarily the SKU format being used.
    barcode: string; // aka upc number
    description: string | null;
    category: Category;
    imageUrl: string | null; // a URL to an image of the product
    isActive: boolean;
    createdAt: ISODate;
    updatedAt: ISODate;
};