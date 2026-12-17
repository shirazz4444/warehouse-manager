import { db, type Tx } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { BadRequestError, ConflictError, NotFoundError } from "@/lib/apiResponse";
import { assertRole, likePattern, viewableWarehouseIds } from "@/lib/serviceHelpers";
import { generateBarcode, generateSku } from "@/lib/identifiers";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, deleteImage, uploadImage } from "@/lib/imageStorage";
import type { Session } from "@/services/authService";
import type { CreateProductInput, ListProductsFilters, UpdateProductInput } from "@/schemas/product";

// functionally, this value should never ever be reached by the loops that use it, but it keeps the compiler happy from saying "uh oh you made a potentially infinite loop!"
const MAX_GENERATE_ATTEMPTS = 5;

async function assertCategory(tx: Tx, categoryId: string) {
    const category = await tx.orm.public.Category.where({ id: categoryId }).first();
    if (!category) throw new NotFoundError("Category not found");
    return category;
}

async function assertActiveSupplier(tx: Tx, supplierId: string) {
    const supplier = await tx.orm.public.Supplier.where({ id: supplierId }).first();
    if (!supplier) throw new NotFoundError("Supplier not found");
    if (!supplier.isActive) throw new ConflictError("This supplier is no longer active");
}

// generates values until one isn't in use; the unique constraints in the database are still the final guard
async function generateUnique(generate: () => string, isTaken: (value: string) => Promise<boolean>): Promise<string> {
    for (let i = 0; i < MAX_GENERATE_ATTEMPTS; i++) {
        const value = generate();
        if (!(await isTaken(value))) return value;
    }
    throw new Error("Could not generate a unique identifier");
}

const skuTaken = (tx: Tx) => async (sku: string) => !!(await tx.orm.public.Product.where({ sku }).first());
const barcodeTaken = (tx: Tx) => async (barcode: string) => !!(await tx.orm.public.Product.where({ barcode }).first());

function assertValidImage(file: File) {
    if (!Object.hasOwn(IMAGE_TYPES, file.type)) throw new BadRequestError("Only JPEG, PNG, or WebP images are allowed");
    if (file.size === 0) throw new BadRequestError("The image is empty");
    if (file.size > MAX_IMAGE_BYTES) throw new BadRequestError("Images must be 2 MB or smaller");
}

function toProduct(p: {
    id: string;
    name: string;
    categoryId: string;
    supplierId: string;
    sku: string;
    barcode: string | null;
    costPrice: number;
    sellingPrice: number;
    description: string | null;
    imageUrl: string | null;
    isActive: boolean;
    createdAt: Date;
}) {
    return {
        id: p.id,
        name: p.name,
        categoryId: p.categoryId,
        supplierId: p.supplierId,
        sku: p.sku,
        barcode: p.barcode,
        costPrice: p.costPrice,
        sellingPrice: p.sellingPrice,
        description: p.description,
        imageUrl: p.imageUrl,
        isActive: p.isActive,
        createdAt: p.createdAt,
    };
}

// #region READ OPERATIONS

// reading is open to every logged-in role (sales staff need to see availability)
// stock figures only cover the warehouses the user can view, which matters for inventory staff
export async function listProducts(filters: ListProductsFilters, session: Session) {
    const { search, categoryId, supplierId, isActive, sortBy, sortDir, page, limit } = filters;

    let query = db.orm.public.Product.where({});
    if (categoryId) query = query.where({ categoryId });
    if (supplierId) query = query.where({ supplierId });
    if (isActive !== undefined) query = query.where({ isActive });
    if (search) {
        const pattern = likePattern(search);
        query = query.where((p) => or(p.name.ilike(pattern), p.sku.ilike(pattern), p.barcode.ilike(pattern)));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(p) => (sortDir === "asc" ? p[sortBy].asc() : p[sortBy].desc()), (p) => p.id.asc()])
        .include("category")
        .include("supplier")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    // total stock is the product's quantity summed across the warehouses this user can view
    const scope = await viewableWarehouseIds(session);
    const ids = rows.map((p) => p.id);
    let inventoryQuery = db.orm.public.WarehouseInventory.where((i) => i.productId.in(ids));
    if (scope !== null) inventoryQuery = inventoryQuery.where((i) => i.warehouseId.in(scope));
    const inventory = ids.length > 0 && (scope === null || scope.length > 0) ? await inventoryQuery.all() : [];

    const items = rows.map((p) => ({
        ...toProduct(p),
        categoryName: p.category.name,
        supplierName: p.supplier.companyName,
        totalStock: inventory.filter((i) => i.productId === p.id).reduce((sum, i) => sum + i.quantity, 0),
    }));
    return { items, total, page, limit };
}

export async function getProduct(productId: string, session: Session) {
    const product = await db.orm.public.Product
        .where({ id: productId })
        .include("category")
        .include("supplier")
        .first();
    if (!product) throw new NotFoundError("Product not found");

    // only the warehouses this user can view
    const scope = await viewableWarehouseIds(session);
    let inventoryQuery = db.orm.public.WarehouseInventory.where({ productId });
    if (scope !== null) inventoryQuery = inventoryQuery.where((i) => i.warehouseId.in(scope));
    const inventory = scope !== null && scope.length === 0 ? [] : await inventoryQuery.include("warehouse").all();

    return {
        ...toProduct(product),
        categoryName: product.category.name,
        supplierName: product.supplier.companyName,
        totalStock: inventory.reduce((sum, i) => sum + i.quantity, 0),
        inventory: inventory.map((i) => ({
            warehouseId: i.warehouseId,
            warehouseName: i.warehouse.name,
            quantity: i.quantity,
            minimumStock: i.minimumStock,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createProduct(input: CreateProductInput, session: Session) {
    assertRole(session, "ADMIN");

    return db.transaction(async (tx) => {
        const category = await assertCategory(tx, input.categoryId);
        await assertActiveSupplier(tx, input.supplierId);

        let sku: string;
        if (input.sku !== undefined) {
            if (await skuTaken(tx)(input.sku)) throw new ConflictError("A product with this SKU already exists");
            sku = input.sku;
        } else {
            sku = await generateUnique(() => generateSku(category), skuTaken(tx));
        }

        // undefined generates a barcode, null means the product has none
        let barcode: string | null;
        if (input.barcode === undefined) {
            barcode = await generateUnique(generateBarcode, barcodeTaken(tx));
        } else {
            if (input.barcode !== null && (await barcodeTaken(tx)(input.barcode))) {
                throw new ConflictError("A product with this barcode already exists");
            }
            barcode = input.barcode;
        }

        const product = await tx.orm.public.Product.create({
            name: input.name,
            categoryId: input.categoryId,
            supplierId: input.supplierId,
            sku,
            barcode,
            costPrice: input.costPrice,
            sellingPrice: input.sellingPrice,
            description: input.description,
            imageUrl: null,
            isActive: true,
        });
        return { id: product.id, sku, barcode };
    });
}

// changing a product's category never changes its SKU, since SKUs are only generated at creation
export async function updateProduct(productId: string, input: UpdateProductInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const product = await tx.orm.public.Product.where({ id: productId }).first();
        if (!product) throw new NotFoundError("Product not found");

        if (input.categoryId !== undefined && input.categoryId !== product.categoryId) {
            await assertCategory(tx, input.categoryId);
        }
        if (input.supplierId !== undefined && input.supplierId !== product.supplierId) {
            await assertActiveSupplier(tx, input.supplierId);
        }
        if (input.sku !== undefined && input.sku !== product.sku && (await skuTaken(tx)(input.sku))) {
            throw new ConflictError("A product with this SKU already exists");
        }
        if (
            input.barcode !== undefined &&
            input.barcode !== null &&
            input.barcode !== product.barcode &&
            (await barcodeTaken(tx)(input.barcode))
        ) {
            throw new ConflictError("A product with this barcode already exists");
        }

        await tx.orm.public.Product.where({ id: productId }).update(input);
    });
}

// products with any order, transfer, or stock history can't be deleted (deactivate them instead) since that history references them
export async function deleteProduct(productId: string, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    const imageUrl = await db.transaction(async (tx) => {
        const product = await tx.orm.public.Product.where({ id: productId }).first();
        if (!product) throw new NotFoundError("Product not found");

        const [purchaseItem, salesItem, transferItem, transaction] = await Promise.all([
            tx.orm.public.PurchaseOrderItem.where({ productId }).first(),
            tx.orm.public.SalesOrderItem.where({ productId }).first(),
            tx.orm.public.StockTransferItem.where({ productId }).first(),
            tx.orm.public.StockTransaction.where({ productId }).first(),
        ]);
        if (purchaseItem || salesItem || transferItem || transaction) {
            throw new ConflictError("This product has order or stock history and cannot be deleted. Deactivate it instead");
        }

        const inventory = await tx.orm.public.WarehouseInventory.where({ productId }).all();
        if (inventory.some((i) => i.quantity > 0)) {
            throw new ConflictError("This product still has stock in a warehouse and cannot be deleted");
        }

        await tx.orm.public.WarehouseInventory.where({ productId }).deleteAll();
        await tx.orm.public.Product.where({ id: productId }).deleteAll();
        return product.imageUrl;
    });

    if (imageUrl) await deleteImage(imageUrl);
}

// a product has one image, so this replaces any existing one
export async function setProductImage(productId: string, file: File, session: Session) {
    assertRole(session, "ADMIN");
    assertValidImage(file);

    const product = await db.orm.public.Product.where({ id: productId }).first();
    if (!product) throw new NotFoundError("Product not found");

    const imageUrl = await uploadImage(`products/${productId}`, file);
    try {
        await db.orm.public.Product.where({ id: productId }).update({ imageUrl });
    } catch (error) {
        await deleteImage(imageUrl);
        throw error;
    }

    if (product.imageUrl) await deleteImage(product.imageUrl);
    return { imageUrl };
}

export async function removeProductImage(productId: string, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    const product = await db.orm.public.Product.where({ id: productId }).first();
    if (!product) throw new NotFoundError("Product not found");
    if (!product.imageUrl) throw new NotFoundError("This product has no image");

    await db.orm.public.Product.where({ id: productId }).update({ imageUrl: null });
    await deleteImage(product.imageUrl);
}

// #endregion WRITE OPERATIONS