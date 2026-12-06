import { ID, ISODate, Money } from "./common";
import { Category } from "./category";

// this type describes a type of product (e.g. roasted salted cashews), NOT an individual unit of a single product (e.g. a single bag of roasted salted cashews)
export type Product = {
    id: ID;
    name: string;
    // multiple physical units of an identical product will have the exact same SKU and barcode
    sku: string; // essentially a unique ID that also describes the product. e.g. TSH-WHT-XL-PLY is a white t-shirt in size XL made of polyester. this example is not necessarily the SKU format being used.
    barcode: string; // aka upc number
    description: string | null;
    category: Category;
    // TODO: stock and minimumStock should probably be tracked per warehouse, not per product. this would call for a new type warehouseProductStock
    stock: number; // the current stock level of this product in the warehouse
    minimumStock: number; // if the stock falls below this threshold, it should be flagged for restocking
    costPrice: Money; // how much it costs to stock this product
    sellingPrice: Money; // how much we are selling it for
    image: string | null; // a URL to an image of the product
    isActive: boolean;
    createdAt: ISODate;
    updatedAt: ISODate;
};