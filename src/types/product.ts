import { ID, ISODateTime, Money } from "./common";

// this type describes a type of product (e.g. roasted salted cashews), NOT an individual unit of a single product (e.g. a single bag of roasted salted cashews)
export type Product = {
    id: ID;
    name: string;
    categoryId: ID; // reference to the category this product belongs to
    supplierId: ID; // reference to the supplier of this product
    // multiple physical units of an identical product will have the exact same SKU and barcode but no two different products should ever have the same SKU or barcode.
    sku: string; // essentially a unique ID that also describes the product. e.g. TSH-WHT-XL-PLY is a white t-shirt in size XL made of polyester. this example is not necessarily the SKU format being used.
    barcode: string | null; // aka upc number; optional as not all products have a barcode
    costPrice: Money; // how much it costs per unit to stock this product at this warehouse
    sellingPrice: Money; // how much it is sold for per unit at this warehouse
    description: string | null;
    imageUrl: string | null; // a URL to an image of the product
    isActive: boolean;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};