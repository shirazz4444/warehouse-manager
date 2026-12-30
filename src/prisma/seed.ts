import { faker } from "@faker-js/faker";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { calculateTotal } from "../lib/calculateTotal";
import { UNAMBIGUOUS_CHARS_UPPERCASE } from "../lib/noLookalikes";

// run this script via `npx tsx src/prisma/seed.ts` or `npm run seed` (requires tsx: `npm install -D tsx`)
// for automatically seeding the backend database with fresh data (for testing and demo only; not for use during "real" deployments)
// WARNING: running the script will overwrite all pre-existing data in the database

faker.seed(42); // same data on every run

// default email domain and password for all users created via the database seeder; loaded from .env (cannot run without it)
const EMAIL_DOMAIN = process.env.EMAIL_DOMAIN ??
    (() => {
        throw new Error("EMAIL_DOMAIN is missing from .env");
    })();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ??
    (() => {
        throw new Error("DEMO_PASSWORD is missing from .env");
    })();

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const NOW = Date.now();

// ---------- how much data ----------

const USER_COUNT = 14; // including the hardcoded ones (there are always 7)
const CUSTOMER_COUNT = 30;
const SUPPLIER_COUNT = 8; // the last one is inactive
const PURCHASE_ORDER_COUNT = 45;
const SALES_ORDER_COUNT = 90; // fewer fulfilled orders are made if there isn't stock for them at the time
const MANUAL_OP_COUNT = 36; // manual stock-ins, stock-outs, and adjustments
const HISTORY_DAYS = 90; // how far back finished orders and stock changes go
const TAX_RATE = 0.1;

// ---------- types ----------

type Role = "ADMIN" | "WAREHOUSE_MANAGER" | "INVENTORY_STAFF" | "SALES_STAFF";
type PoStatus = "DRAFT" | "PENDING" | "APPROVED" | "RECEIVED" | "CANCELLED";
type SoStatus = "PENDING" | "CONFIRMED" | "FULFILLED" | "CANCELLED";
type InvState = "DRAFT" | "ISSUED" | "PAID" | "VOID";
type Method = "CASH" | "CARD" | "BANK_TRANSFER" | "OTHER";
type TransferState = "DRAFT" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type RefType = "MANUAL" | "PURCHASE_ORDER" | "SALES_ORDER" | "STOCK_TRANSFER";

type UserSeed = { id: string; name: string; email: string; role: Role; isActive: boolean };
type SupplierSeed = {
    id: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    address: string;
    isActive: boolean;
};
type WarehouseSeed = { id: string; name: string; address: string; isActive: boolean };
type ProductSeed = {
    id: string;
    name: string;
    categoryId: string;
    supplierId: string;
    sku: string;
    barcode: string | null;
    costPrice: number;
    sellingPrice: number;
    description: string;
    isActive: boolean;
};

type Line = { product: ProductSeed; quantity: number };

type PoRow = {
    id: string;
    orderNumber: string;
    supplierId: string;
    warehouseId: string;
    status: PoStatus;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    notes: string | null;
    expectedAt: Date | null;
    sentAt: Date | null;
    sentById: string | null;
    approvedAt: Date | null;
    receivedAt: Date | null;
    receivedById: string | null;
    cancelledAt: Date | null;
    cancelledById: string | null;
    paidAt: Date | null;
    paidById: string | null;
    createdById: string;
};

type OrderItemRow = {
    id: string;
    productId: string;
    quantity: number;
    productName: string;
    productSku: string;
    unitPrice: number;
};

type SoRow = {
    id: string;
    orderNumber: string;
    token: string;
    customerId: string;
    warehouseId: string | null;
    status: SoStatus;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    notes: string | null;
    confirmedAt: Date | null;
    confirmedById: string | null;
    fulfilledAt: Date | null;
    fulfilledById: string | null;
    cancelledAt: Date | null;
    cancelledById: string | null;
};

type InvoiceRow = {
    id: string;
    invoiceNumber: string;
    token: string;
    salesOrderId: string;
    customerId: string;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    amountPaid: number;
    status: InvState;
    paymentMethod: Method | null;
    notes: string | null;
    issuedAt: Date | null;
    issuedById: string | null;
    paidAt: Date | null;
    voidedAt: Date | null;
    voidedById: string | null;
};

type TransferRow = {
    id: string;
    transferNumber: string;
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    status: TransferState;
    notes: string | null;
    startedAt: Date | null;
    startedById: string | null;
    completedAt: Date | null;
    completedById: string | null;
    cancelledAt: Date | null;
    cancelledById: string | null;
    createdById: string;
};

type LedgerRow = {
    id: string;
    warehouseId: string;
    productId: string;
    referenceType: RefType;
    referenceId: string | null;
    transactionType: "IN" | "OUT";
    quantity: number;
    quantityBefore: number;
    quantityAfter: number;
    actorId: string;
    reason: string | null;
    createdAt: Date; // stock transactions are never edited, so they have no updatedAt
};

// ---------- catalogs (money in cents) ----------

const WAREHOUSE_NAMES = [
    "Main Distribution Center",
    "East Coast Fulfillment Center",
    "West Coast Warehouse",
    "Midwest Regional Depot",
    "Legacy Storage Facility", // the last one is inactive and holds nothing
];

// the last item of two categories is discontinued: inactive, and supplied by the inactive supplier
const CATALOG: {
    name: string;
    prefix: string;
    description: string;
    items: [name: string, cost: number, discontinued?: boolean][];
}[] = [
        {
            name: "Electronics",
            prefix: "ELEC",
            description: "Computer accessories, audio, and small electronics.",
            items: [
                ["Wireless Mouse", 1200],
                ["USB-C Charging Cable (2 m)", 450],
                ["Bluetooth Speaker", 2800],
                ['27" LED Monitor', 11500],
                ["Mechanical Keyboard", 4200],
                ["Webcam 1080p", 2900],
                ["Portable Power Bank 20000 mAh", 2200],
            ],
        },
        {
            name: "Office Supplies",
            prefix: "OFFC",
            description: "Everyday stationery and desk supplies.",
            items: [
                ["Ballpoint Pens (12 pack)", 300],
                ["A4 Copy Paper (500 sheets)", 450],
                ["Stapler", 550],
                ["Sticky Notes (12 pack)", 400],
                ["Desk Organizer", 900],
                ["Whiteboard Markers (8 pack)", 500],
                ["Manila Folders (100 pack)", 800],
            ],
        },
        {
            name: "Furniture",
            prefix: "FURN",
            description: "Office and home furniture.",
            items: [
                ["Ergonomic Office Chair", 9500],
                ["Standing Desk Frame", 15500],
                ["Bookshelf (5-tier)", 6200],
                ["Filing Cabinet (2-drawer)", 5400],
                ["Monitor Stand", 1800],
                ["Footrest", 1600],
                ["Storage Ottoman", 3200, true],
            ],
        },
        {
            name: "Tools & Hardware",
            prefix: "TOOL",
            description: "Hand tools, power tools, and fasteners.",
            items: [
                ["Cordless Drill", 5200],
                ["Hammer (16 oz)", 1100],
                ["Screwdriver Set (32 pc)", 1500],
                ["Adjustable Wrench", 1300],
                ["Tape Measure (25 ft)", 700],
                ["Safety Glasses", 400],
                ["Work Gloves", 600],
            ],
        },
        {
            name: "Home & Kitchen",
            prefix: "HOME",
            description: "Kitchenware and household essentials.",
            items: [
                ["Stainless Steel Water Bottle", 900],
                ["Non-stick Frying Pan", 1800],
                ["Electric Kettle", 2400],
                ["Glass Storage Containers (5 pc)", 1700],
                ["Kitchen Knife Set", 3600],
                ["Cotton Bath Towels (4 pack)", 2000],
                ["Desk Lamp", 1400, true],
            ],
        },
        {
            name: "Safety & Workwear",
            prefix: "WORK",
            description: "Protective gear and workwear.",
            items: [
                ["Hi-Vis Safety Vest", 800],
                ["Steel-Toe Work Boots", 4800],
                ["Hard Hat", 1200],
                ["Winter Work Jacket", 5500],
                ["Ear Protection Muffs", 900],
                ["Disposable Respirators (20 pack)", 1500],
                ["Rain Poncho", 500],
            ],
        },
    ];

const PO_NOTES = [
    "Please deliver to the loading dock",
    "Rush order",
    "Confirm quantities before shipping",
    "Replenishment for seasonal demand",
];

const SO_NOTES = [
    "Leave at the front desk",
    "Call before delivery",
    "Gift, please leave the invoice out of the box",
    "Please deliver in the morning",
];

const TRANSFER_NOTES = [
    "Rebalancing stock between sites",
    "Needed for an upcoming promotion",
    "Consolidating slow movers",
];

const IN_REASONS = [
    "Returned by customer and restocked",
    "Found during shelf check",
    "Stock moved in from overflow storage",
    "Opening balance correction",
];

const OUT_REASONS = [
    "Damaged in handling",
    "Expired stock removed",
    "Used as a display sample",
    "Lost during inventory check",
];

// how many transfers there are of each status
const TRANSFER_STATUSES: TransferState[] = [
    ...Array<TransferState>(7).fill("COMPLETED"),
    ...Array<TransferState>(2).fill("IN_PROGRESS"),
    ...Array<TransferState>(2).fill("DRAFT"),
    "CANCELLED",
];

// ---------- helpers ----------

const slug = (n: string) => n.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");

// emails come from names, so every name has to be unique
const usedNames = new Set(["Admin", "Maria Lopez", "Daniel Kim", "Priya Nair", "Tom Becker", "Emma Wilson", "Liam Carter"]);
function uniqueName(): string {
    let name: string;
    do name = `${faker.person.firstName()} ${faker.person.lastName()}`;
    while (usedNames.has(name));
    usedNames.add(name);
    return name;
}

function uniqueValue(used: Set<string>, make: () => string): string {
    let value: string;
    do value = make();
    while (used.has(value));
    used.add(value);
    return value;
}

function dayAt(offset: number, hour: number, min = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    d.setHours(hour, min, 0, 0);
    return d;
}

// a random working-hours time on the given day (negative = past)
const randomTime = (offset: number) => dayAt(offset, faker.number.int({ min: 9, max: 17 }), faker.number.int({ min: 0, max: 59 }));

const notFuture = (d: Date) => new Date(Math.min(d.getTime(), NOW - HOUR));
const plus = (d: Date, ms: number) => new Date(d.getTime() + ms);

async function insertAll<T>(rows: T[], insert: (batch: T[]) => PromiseLike<unknown>): Promise<void> {
    for (let i = 0; i < rows.length; i += 500) await insert(rows.slice(i, i + 500));
}

const usedNumbers = new Set<string>();
const usedTokens = new Set<string>();
const usedSkus = new Set<string>();
const usedBarcodes = new Set<string>();

// same format as generateDocumentNumber, but dated by the record (and seeded, so it's the same on every run)
function docNumber(prefix: "PO" | "SO" | "TRF" | "INV", date: Date): string {
    const day = date.toISOString().slice(0, 10).replace(/-/g, "");
    return uniqueValue(usedNumbers, () => `${prefix}-${day}-${faker.string.fromCharacters(UNAMBIGUOUS_CHARS_UPPERCASE, 6)}`);
}

const makeToken = () => uniqueValue(usedTokens, () => faker.string.hexadecimal({ length: 32, casing: "lower", prefix: "" }));

// 11 random digits followed by the UPC-A check digit
function makeBarcode(): string {
    return uniqueValue(usedBarcodes, () => {
        const digits = Array.from({ length: 11 }, () => faker.number.int({ min: 0, max: 9 }));
        const sum = digits.reduce((total, d, i) => total + (i % 2 === 0 ? d * 3 : d), 0);
        return [...digits, (10 - (sum % 10)) % 10].join("");
    });
}

// ---------- users (the first seven are hardcoded, the rest are generated) ----------

const hardcodedUsers: { name: string; email: string; role: Role }[] = [
    { name: "Admin", email: `admin@${EMAIL_DOMAIN}`, role: "ADMIN" },
    { name: "Maria Lopez", email: `manager@${EMAIL_DOMAIN}`, role: "WAREHOUSE_MANAGER" },
    { name: "Daniel Kim", email: `manager2@${EMAIL_DOMAIN}`, role: "WAREHOUSE_MANAGER" },
    { name: "Priya Nair", email: `inventory@${EMAIL_DOMAIN}`, role: "INVENTORY_STAFF" },
    { name: "Tom Becker", email: `inventory2@${EMAIL_DOMAIN}`, role: "INVENTORY_STAFF" },
    { name: "Emma Wilson", email: `sales@${EMAIL_DOMAIN}`, role: "SALES_STAFF" },
    { name: "Liam Carter", email: `sales2@${EMAIL_DOMAIN}`, role: "SALES_STAFF" },
];

const userSeeds: UserSeed[] = [
    ...hardcodedUsers.map((u): UserSeed => ({ id: randomUUID(), ...u, isActive: true })),
    ...Array.from({ length: Math.max(0, USER_COUNT - hardcodedUsers.length) }, (): UserSeed => {
        const name = uniqueName();
        return {
            id: randomUUID(),
            name,
            email: `${slug(name)}@${EMAIL_DOMAIN}`,
            role: faker.helpers.weightedArrayElement<Role>([
                { weight: 40, value: "INVENTORY_STAFF" },
                { weight: 35, value: "SALES_STAFF" },
                { weight: 25, value: "WAREHOUSE_MANAGER" },
            ]),
            isActive: !faker.datatype.boolean({ probability: 0.12 }), // about 1 in 8 are deactivated
        };
    }),
];

// ---------- warehouses and who is assigned to them ----------

const warehouses: WarehouseSeed[] = WAREHOUSE_NAMES.map((name, i) => ({
    id: randomUUID(),
    name,
    address: `${faker.location.streetAddress()}, ${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`,
    isActive: i < WAREHOUSE_NAMES.length - 1,
}));
const activeWarehouses = warehouses.filter((w) => w.isActive);

// only warehouse managers and inventory staff are assigned to warehouses (every active warehouse has a manager)
const assignedTo = new Map<string, string[]>();
const [manager1, manager2, inventory1, inventory2] = [userSeeds[1], userSeeds[2], userSeeds[3], userSeeds[4]];
assignedTo.set(manager1.id, [activeWarehouses[0].id, activeWarehouses[1].id]);
assignedTo.set(manager2.id, [activeWarehouses[2].id, activeWarehouses[3].id]);
assignedTo.set(inventory1.id, [activeWarehouses[0].id, activeWarehouses[1].id]);
assignedTo.set(inventory2.id, [activeWarehouses[2].id, activeWarehouses[3].id]);
for (const u of userSeeds.slice(hardcodedUsers.length)) {
    if (u.role === "WAREHOUSE_MANAGER" || u.role === "INVENTORY_STAFF") {
        assignedTo.set(u.id, faker.helpers.arrayElements(activeWarehouses, { min: 1, max: 2 }).map((w) => w.id));
    }
}

// the active users who can do something for a warehouse (admins and sales staff aren't tied to a warehouse)
function actorsFor(warehouseId: string, roles: Role[]): string[] {
    return userSeeds.flatMap((u) =>
        u.isActive &&
            roles.includes(u.role) &&
            (u.role === "ADMIN" || u.role === "SALES_STAFF" || (assignedTo.get(u.id) ?? []).includes(warehouseId))
            ? [u.id]
            : []
    );
}

const MANAGE: Role[] = ["ADMIN", "WAREHOUSE_MANAGER"]; // purchase orders and transfers
const STOCK: Role[] = ["ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_STAFF"]; // manual stock operations
const SALES: Role[] = ["ADMIN", "SALES_STAFF"]; // managing sales orders and invoices
const FULFIL: Role[] = ["ADMIN", "SALES_STAFF", "WAREHOUSE_MANAGER", "INVENTORY_STAFF"]; // fulfilling an order

// ---------- categories, suppliers, products, customers ----------

const categories = CATALOG.map((c) => ({ id: randomUUID(), name: c.name, description: c.description, skuPrefix: c.prefix }));

const usedCompanies = new Set<string>();
const suppliers: SupplierSeed[] = Array.from({ length: SUPPLIER_COUNT }, (_, i) => {
    const companyName = uniqueValue(usedCompanies, () => faker.company.name());
    return {
        id: randomUUID(),
        companyName,
        contactPerson: faker.person.fullName(),
        email: `orders@${slug(companyName)}.example`,
        phone: `555-04${String(i + 1).padStart(2, "0")}`,
        address: `${faker.location.streetAddress()}, ${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`,
        isActive: i < SUPPLIER_COUNT - 1,
    };
});
const activeSuppliers = suppliers.filter((s) => s.isActive);
const inactiveSupplier = suppliers[suppliers.length - 1];

let supplierTurn = 0;
const products: ProductSeed[] = CATALOG.flatMap((cat, ci) =>
    cat.items.map(([name, baseCost, discontinued]): ProductSeed => {
        const costPrice = Math.round((baseCost * faker.number.float({ min: 0.9, max: 1.1 })) / 10) * 10;
        const sellingPrice = Math.ceil((costPrice * faker.number.float({ min: 1.3, max: 1.9 })) / 100) * 100 - 1; // e.g. $17.99
        return {
            id: randomUUID(),
            name,
            categoryId: categories[ci].id,
            supplierId: discontinued ? inactiveSupplier.id : activeSuppliers[supplierTurn++ % activeSuppliers.length].id,
            sku: uniqueValue(usedSkus, () => `${cat.prefix}-${faker.string.fromCharacters(UNAMBIGUOUS_CHARS_UPPERCASE, 6)}`),
            barcode: faker.datatype.boolean({ probability: 0.1 }) ? null : makeBarcode(),
            costPrice,
            sellingPrice,
            description: faker.commerce.productDescription(),
            isActive: !discontinued,
        };
    })
);
const activeProducts = products.filter((p) => p.isActive);
const productsBySupplier = new Map<string, ProductSeed[]>(
    activeSuppliers.map((s) => [s.id, activeProducts.filter((p) => p.supplierId === s.id)])
);

const customers = Array.from({ length: CUSTOMER_COUNT }, (_, i) => {
    const name = uniqueName();
    return {
        id: randomUUID(),
        name,
        email: `${slug(name)}@example.com`,
        phone: faker.datatype.boolean({ probability: 0.85 }) ? `555-05${String(i + 1).padStart(2, "0")}` : null,
        address: faker.datatype.boolean({ probability: 0.8 }) ? `${faker.location.streetAddress()}, ${faker.location.city()}` : null,
    };
});

// ---------- stock bookkeeping ----------
// every stock change goes through post(), which keeps the running quantity of each product in each warehouse
// and records the matching stock transaction, so the ledger always adds up to the inventory

const balance = new Map<string, number>();
const minimums = new Map<string, number>();
const ledger: LedgerRow[] = [];
// the moment of the stock change being posted: set to each event's date while the events run (see below)
let clock = new Date(NOW);
// the first and last time each product in each warehouse had a stock change, for the inventory rows' timestamps
const pairTimes = new Map<string, { first: Date; last: Date }>();
const pairKey = (warehouseId: string, productId: string) => `${warehouseId}:${productId}`;
const onHand = (warehouseId: string, productId: string) => balance.get(pairKey(warehouseId, productId)) ?? 0;

function minimumFor(warehouseId: string, productId: string): number {
    const key = pairKey(warehouseId, productId);
    if (!minimums.has(key)) minimums.set(key, faker.number.int({ min: 1, max: 6 }) * 5);
    return minimums.get(key)!;
}

function post(
    warehouseId: string,
    productId: string,
    delta: number,
    actorId: string,
    ref: { type: RefType; id: string | null; reason: string | null }
) {
    const before = onHand(warehouseId, productId);
    const after = before + delta;
    if (after < 0) throw new Error("Seed bug: a stock change would make the quantity negative");

    balance.set(pairKey(warehouseId, productId), after);
    minimumFor(warehouseId, productId);
    const times = pairTimes.get(pairKey(warehouseId, productId));
    pairTimes.set(pairKey(warehouseId, productId), { first: times?.first ?? clock, last: clock });
    ledger.push({
        id: randomUUID(),
        warehouseId,
        productId,
        referenceType: ref.type,
        referenceId: ref.id,
        transactionType: delta > 0 ? "IN" : "OUT",
        quantity: delta,
        quantityBefore: before,
        quantityAfter: after,
        actorId,
        reason: ref.reason,
        createdAt: clock,
    });
}

// ---------- documents ----------

const poRows: PoRow[] = [];
const poItemRows: (OrderItemRow & { purchaseOrderId: string })[] = [];
const soRows: SoRow[] = [];
const soItemRows: (OrderItemRow & { salesOrderId: string })[] = [];
const invoiceRows: InvoiceRow[] = [];
const transferRows: TransferRow[] = [];
const transferItemRows: { id: string; stockTransferId: string; productId: string; quantity: number; productName: string; productSku: string }[] = [];

// events that change stock are collected first and then run in date order, so a sale or transfer is only made
// when the stock is really there at that moment
type SeedEvent = { at: number; run: () => void };
const events: SeedEvent[] = [];
let skippedEvents = 0;

// ---- purchase orders ----

type PurchaseOrderArgs = {
    status: PoStatus;
    supplierId: string;
    warehouseId: string;
    lines: Line[];
    createdById: string;
    numberDate: Date;
    sentAt?: Date;
    sentById?: string;
    approvedAt?: Date;
    receivedAt?: Date;
    receivedById?: string;
    cancelledAt?: Date;
    cancelledById?: string;
    paidAt?: Date;
    paidById?: string;
    expectedAt?: Date;
};

function addPurchaseOrder(args: PurchaseOrderArgs) {
    const taxRate = faker.helpers.arrayElement([0, 0.05, 0.08, 0.1]);
    const discountRate = faker.helpers.arrayElement([0, 0, 0.02, 0.05]);
    const totals = calculateTotal({
        items: args.lines.map((l) => ({ unitPrice: l.product.costPrice, quantity: l.quantity })),
        taxRate,
        discountRate,
    });

    const row: PoRow = {
        id: randomUUID(),
        orderNumber: docNumber("PO", args.numberDate),
        supplierId: args.supplierId,
        warehouseId: args.warehouseId,
        status: args.status,
        ...totals,
        taxRate,
        discountRate,
        notes: faker.datatype.boolean({ probability: 0.3 }) ? faker.helpers.arrayElement(PO_NOTES) : null,
        expectedAt: args.expectedAt ?? null,
        sentAt: args.sentAt ?? null,
        sentById: args.sentById ?? null,
        approvedAt: args.approvedAt ?? null,
        receivedAt: args.receivedAt ?? null,
        receivedById: args.receivedById ?? null,
        cancelledAt: args.cancelledAt ?? null,
        cancelledById: args.cancelledById ?? null,
        paidAt: args.paidAt ?? null,
        paidById: args.paidById ?? null,
        createdById: args.createdById,
    };
    poRows.push(row);
    for (const l of [...args.lines].sort((a, b) => a.product.id.localeCompare(b.product.id))) {
        poItemRows.push({
            id: randomUUID(),
            purchaseOrderId: row.id,
            productId: l.product.id,
            quantity: l.quantity,
            productName: l.product.name,
            productSku: l.product.sku,
            unitPrice: l.product.costPrice,
        });
    }
    return row;
}

let receivedCount = 0;
for (let i = 0; i < PURCHASE_ORDER_COUNT; i++) {
    const status = faker.helpers.weightedArrayElement<PoStatus>([
        { weight: 62, value: "RECEIVED" },
        { weight: 10, value: "PENDING" },
        { weight: 8, value: "APPROVED" },
        { weight: 8, value: "DRAFT" },
        { weight: 12, value: "CANCELLED" },
    ]);
    const supplier = faker.helpers.arrayElement(activeSuppliers);
    const warehouse = faker.helpers.arrayElement(activeWarehouses);
    const managers = actorsFor(warehouse.id, MANAGE);
    const createdById = faker.helpers.arrayElement(managers);

    const pool = productsBySupplier.get(supplier.id)!;
    const lines: Line[] = faker.helpers
        .arrayElements(pool, { min: Math.min(2, pool.length), max: Math.min(5, pool.length) })
        .map((product) => ({ product, quantity: faker.number.int({ min: 20, max: 120, multipleOf: 5 }) }));

    const base = { status, supplierId: supplier.id, warehouseId: warehouse.id, lines, createdById };

    if (status === "RECEIVED") {
        // the first few are early, so there's stock in the warehouses before the sales start
        const offset = receivedCount++ < 14
            ? faker.number.int({ min: -HISTORY_DAYS + 2, max: -60 })
            : faker.number.int({ min: -HISTORY_DAYS + 2, max: -3 });
        const receivedAt = randomTime(offset);
        const approvedAt = plus(receivedAt, -faker.number.int({ min: 2, max: 6 }) * DAY);
        const sentAt = plus(approvedAt, -faker.number.int({ min: 1, max: 3 }) * DAY);
        const receivedById = faker.helpers.arrayElement(managers);
        const paidAt = faker.datatype.boolean({ probability: 0.7 })
            ? plus(receivedAt, faker.number.int({ min: 2, max: 25 }) * DAY)
            : null;
        const paid = paidAt !== null && paidAt.getTime() < NOW - HOUR;

        const po = addPurchaseOrder({
            ...base,
            numberDate: sentAt,
            sentAt,
            sentById: createdById,
            approvedAt,
            receivedAt,
            receivedById,
            expectedAt: plus(receivedAt, faker.number.int({ min: -1, max: 1 }) * DAY),
            ...(paid && { paidAt: paidAt!, paidById: faker.helpers.arrayElement(managers) }),
        });
        events.push({
            at: receivedAt.getTime(),
            run: () => {
                for (const item of poItemRows.filter((r) => r.purchaseOrderId === po.id)) {
                    post(warehouse.id, item.productId, item.quantity, receivedById, { type: "PURCHASE_ORDER", id: po.id, reason: null });
                }
            },
        });
    } else if (status === "APPROVED") {
        const sentAt = randomTime(-faker.number.int({ min: 6, max: 14 }));
        addPurchaseOrder({
            ...base,
            numberDate: sentAt,
            sentAt,
            sentById: createdById,
            approvedAt: notFuture(plus(sentAt, faker.number.int({ min: 1, max: 3 }) * DAY)),
            expectedAt: randomTime(faker.number.int({ min: 2, max: 14 })),
        });
    } else if (status === "PENDING") {
        const sentAt = randomTime(-faker.number.int({ min: 1, max: 6 }));
        addPurchaseOrder({
            ...base,
            numberDate: sentAt,
            sentAt,
            sentById: createdById,
            expectedAt: randomTime(faker.number.int({ min: 5, max: 20 })),
        });
    } else if (status === "DRAFT") {
        addPurchaseOrder({
            ...base,
            numberDate: randomTime(-faker.number.int({ min: 0, max: 7 })),
            expectedAt: faker.datatype.boolean() ? randomTime(faker.number.int({ min: 7, max: 21 })) : undefined,
        });
    } else {
        const wasSent = faker.datatype.boolean();
        const sentAt = wasSent ? randomTime(-faker.number.int({ min: 10, max: 60 })) : undefined;
        const cancelledAt = sentAt
            ? notFuture(plus(sentAt, faker.number.int({ min: 1, max: 5 }) * DAY))
            : randomTime(-faker.number.int({ min: 5, max: 60 }));
        addPurchaseOrder({
            ...base,
            numberDate: sentAt ?? cancelledAt,
            sentAt,
            sentById: sentAt ? createdById : undefined,
            cancelledAt,
            cancelledById: faker.helpers.arrayElement(managers),
        });
    }
}

// ---- sales orders and their invoices ----

function addSalesOrder(args: {
    status: SoStatus;
    customerId: string;
    warehouseId: string | null;
    lines: Line[];
    numberDate: Date;
    confirmedAt?: Date;
    confirmedById?: string;
    fulfilledAt?: Date;
    fulfilledById?: string;
    cancelledAt?: Date;
    cancelledById?: string;
    invoice?: {
        status: InvState;
        issuedAt?: Date;
        issuedById?: string;
        paidAt?: Date;
        method?: Method;
        voidedAt?: Date;
        voidedById?: string;
    };
}): SoRow {
    const discountRate = faker.helpers.arrayElement([0, 0, 0, 0.05, 0.1]);
    const totals = calculateTotal({
        items: args.lines.map((l) => ({ unitPrice: l.product.sellingPrice, quantity: l.quantity })),
        taxRate: TAX_RATE,
        discountRate,
    });

    const row: SoRow = {
        id: randomUUID(),
        orderNumber: docNumber("SO", args.numberDate),
        token: makeToken(),
        customerId: args.customerId,
        warehouseId: args.warehouseId,
        status: args.status,
        ...totals,
        taxRate: TAX_RATE,
        discountRate,
        notes: faker.datatype.boolean({ probability: 0.25 }) ? faker.helpers.arrayElement(SO_NOTES) : null,
        confirmedAt: args.confirmedAt ?? null,
        confirmedById: args.confirmedById ?? null,
        fulfilledAt: args.fulfilledAt ?? null,
        fulfilledById: args.fulfilledById ?? null,
        cancelledAt: args.cancelledAt ?? null,
        cancelledById: args.cancelledById ?? null,
    };
    soRows.push(row);
    for (const l of [...args.lines].sort((a, b) => a.product.id.localeCompare(b.product.id))) {
        soItemRows.push({
            id: randomUUID(),
            salesOrderId: row.id,
            productId: l.product.id,
            quantity: l.quantity,
            productName: l.product.name,
            productSku: l.product.sku,
            unitPrice: l.product.sellingPrice,
        });
    }

    // the invoice is an independent copy of the order's money fields
    const inv = args.invoice;
    if (inv) {
        const paid = inv.status === "PAID";
        invoiceRows.push({
            id: randomUUID(),
            invoiceNumber: docNumber("INV", inv.issuedAt ?? args.confirmedAt ?? args.numberDate),
            token: makeToken(),
            salesOrderId: row.id,
            customerId: args.customerId,
            subtotal: row.subtotal,
            taxRate: row.taxRate,
            taxAmount: row.taxAmount,
            discountRate: row.discountRate,
            discountAmount: row.discountAmount,
            total: row.total,
            amountPaid: paid ? row.total : 0,
            status: inv.status,
            paymentMethod: paid ? inv.method ?? "CARD" : null,
            notes: null,
            issuedAt: inv.issuedAt ?? null,
            issuedById: inv.issuedById ?? null,
            paidAt: paid ? inv.paidAt ?? null : null,
            voidedAt: inv.voidedAt ?? null,
            voidedById: inv.voidedById ?? null,
        });
    }
    return row;
}

const randomMethod = () =>
    faker.helpers.weightedArrayElement<Method>([
        { weight: 40, value: "CARD" },
        { weight: 30, value: "BANK_TRANSFER" },
        { weight: 20, value: "CASH" },
        { weight: 10, value: "OTHER" },
    ]);

const salesStaff = actorsFor("", SALES);
const randomLines = (max: number): Line[] =>
    faker.helpers
        .arrayElements(activeProducts, { min: 1, max })
        .map((product) => ({ product, quantity: faker.number.int({ min: 1, max: 5 }) }));

for (let i = 0; i < SALES_ORDER_COUNT; i++) {
    const status = faker.helpers.weightedArrayElement<SoStatus>([
        { weight: 58, value: "FULFILLED" },
        { weight: 12, value: "CONFIRMED" },
        { weight: 14, value: "PENDING" },
        { weight: 16, value: "CANCELLED" },
    ]);

    if (status === "FULFILLED") {
        // built when its date comes up, so that the warehouse has the stock at that moment
        const fulfilledAt = randomTime(-faker.number.int({ min: 1, max: HISTORY_DAYS - 6 }));
        events.push({
            at: fulfilledAt.getTime(),
            run: () => {
                for (const warehouse of faker.helpers.shuffle([...activeWarehouses])) {
                    const stocked = activeProducts.filter((p) => onHand(warehouse.id, p.id) >= 1);
                    if (stocked.length === 0) continue;

                    const lines: Line[] = faker.helpers
                        .arrayElements(stocked, { min: 1, max: Math.min(4, stocked.length) })
                        .map((product) => ({
                            product,
                            quantity: faker.number.int({ min: 1, max: Math.min(6, onHand(warehouse.id, product.id)) }),
                        }));

                    const confirmedAt = plus(fulfilledAt, -(faker.number.int({ min: 1, max: 3 }) * DAY + faker.number.int({ min: 0, max: 6 }) * HOUR));
                    const issuedAt = plus(confirmedAt, faker.number.int({ min: 1, max: 4 }) * HOUR);
                    const invoiceStatus = faker.helpers.weightedArrayElement<InvState>([
                        { weight: 65, value: "PAID" },
                        { weight: 30, value: "ISSUED" },
                        { weight: 5, value: "DRAFT" },
                    ]);
                    const fulfilledById = faker.helpers.arrayElement(actorsFor(warehouse.id, FULFIL));

                    const order = addSalesOrder({
                        status: "FULFILLED",
                        customerId: faker.helpers.arrayElement(customers).id,
                        warehouseId: warehouse.id,
                        lines,
                        numberDate: confirmedAt,
                        confirmedAt,
                        confirmedById: faker.helpers.arrayElement(salesStaff),
                        fulfilledAt,
                        fulfilledById,
                        invoice:
                            invoiceStatus === "DRAFT"
                                ? { status: "DRAFT" }
                                : {
                                    status: invoiceStatus,
                                    issuedAt,
                                    issuedById: faker.helpers.arrayElement(salesStaff),
                                    paidAt: notFuture(plus(issuedAt, faker.number.int({ min: 1, max: 96 }) * HOUR)),
                                    method: randomMethod(),
                                },
                    });
                    for (const l of [...lines].sort((a, b) => a.product.id.localeCompare(b.product.id))) {
                        post(warehouse.id, l.product.id, -l.quantity, fulfilledById, { type: "SALES_ORDER", id: order.id, reason: null });
                    }
                    return;
                }
                skippedEvents++;
            },
        });
    } else if (status === "CONFIRMED") {
        const warehouse = faker.helpers.arrayElement(activeWarehouses);
        const confirmedAt = randomTime(-faker.number.int({ min: 1, max: 6 }));
        const invoiceStatus = faker.helpers.weightedArrayElement<InvState>([
            { weight: 45, value: "DRAFT" },
            { weight: 45, value: "ISSUED" },
            { weight: 10, value: "PAID" },
        ]);
        const issuedAt = notFuture(plus(confirmedAt, 2 * HOUR));
        addSalesOrder({
            status,
            customerId: faker.helpers.arrayElement(customers).id,
            warehouseId: warehouse.id,
            lines: randomLines(4),
            numberDate: confirmedAt,
            confirmedAt,
            confirmedById: faker.helpers.arrayElement(salesStaff),
            invoice:
                invoiceStatus === "DRAFT"
                    ? { status: "DRAFT" }
                    : {
                        status: invoiceStatus,
                        issuedAt,
                        issuedById: faker.helpers.arrayElement(salesStaff),
                        paidAt: notFuture(plus(issuedAt, faker.number.int({ min: 1, max: 24 }) * HOUR)),
                        method: randomMethod(),
                    },
        });
    } else if (status === "PENDING") {
        addSalesOrder({
            status,
            customerId: faker.helpers.arrayElement(customers).id,
            warehouseId: null,
            lines: randomLines(4),
            numberDate: randomTime(-faker.number.int({ min: 0, max: 4 })),
        });
    } else if (faker.datatype.boolean()) {
        // cancelled after being confirmed: the invoice was voided
        const warehouse = faker.helpers.arrayElement(activeWarehouses);
        const confirmedAt = randomTime(-faker.number.int({ min: 5, max: 60 }));
        const cancelledAt = notFuture(plus(confirmedAt, faker.number.int({ min: 1, max: 3 }) * DAY));
        const issued = faker.datatype.boolean();
        const cancelledById = faker.helpers.arrayElement(salesStaff);
        addSalesOrder({
            status,
            customerId: faker.helpers.arrayElement(customers).id,
            warehouseId: warehouse.id,
            lines: randomLines(3),
            numberDate: confirmedAt,
            confirmedAt,
            confirmedById: faker.helpers.arrayElement(salesStaff),
            cancelledAt,
            cancelledById,
            invoice: {
                status: "VOID",
                issuedAt: issued ? notFuture(plus(confirmedAt, 2 * HOUR)) : undefined,
                issuedById: issued ? faker.helpers.arrayElement(salesStaff) : undefined,
                voidedAt: cancelledAt,
                voidedById: cancelledById,
            },
        });
    } else {
        // cancelled while still pending: it never had a warehouse or an invoice
        const cancelledAt = randomTime(-faker.number.int({ min: 3, max: 60 }));
        addSalesOrder({
            status,
            customerId: faker.helpers.arrayElement(customers).id,
            warehouseId: null,
            lines: randomLines(3),
            numberDate: plus(cancelledAt, -faker.number.int({ min: 1, max: 3 }) * DAY),
            cancelledAt,
            cancelledById: faker.helpers.arrayElement(salesStaff),
        });
    }
}

// ---- stock transfers ----

function addTransfer(args: {
    status: TransferState;
    sourceId: string;
    destinationId: string;
    lines: { product: ProductSeed; quantity: number }[];
    createdById: string;
    numberDate: Date;
    startedAt?: Date;
    startedById?: string;
    completedAt?: Date;
    completedById?: string;
    cancelledAt?: Date;
    cancelledById?: string;
}): TransferRow {
    const row: TransferRow = {
        id: randomUUID(),
        transferNumber: docNumber("TRF", args.numberDate),
        sourceWarehouseId: args.sourceId,
        destinationWarehouseId: args.destinationId,
        status: args.status,
        notes: faker.datatype.boolean({ probability: 0.4 }) ? faker.helpers.arrayElement(TRANSFER_NOTES) : null,
        startedAt: args.startedAt ?? null,
        startedById: args.startedById ?? null,
        completedAt: args.completedAt ?? null,
        completedById: args.completedById ?? null,
        cancelledAt: args.cancelledAt ?? null,
        cancelledById: args.cancelledById ?? null,
        createdById: args.createdById,
    };
    transferRows.push(row);
    for (const l of [...args.lines].sort((a, b) => a.product.id.localeCompare(b.product.id))) {
        transferItemRows.push({
            id: randomUUID(),
            stockTransferId: row.id,
            productId: l.product.id,
            quantity: l.quantity,
            productName: l.product.name,
            productSku: l.product.sku,
        });
    }
    return row;
}

for (const status of TRANSFER_STATUSES) {
    if (status === "COMPLETED") {
        // built when its date comes up, so that the source warehouse has the stock at that moment
        const completedAt = randomTime(-faker.number.int({ min: 2, max: HISTORY_DAYS - 10 }));
        events.push({
            at: completedAt.getTime(),
            run: () => {
                for (const source of faker.helpers.shuffle([...activeWarehouses])) {
                    const stocked = activeProducts.filter((p) => onHand(source.id, p.id) >= 1);
                    if (stocked.length === 0) continue;

                    const destination = faker.helpers.arrayElement(activeWarehouses.filter((w) => w.id !== source.id));
                    const lines = faker.helpers
                        .arrayElements(stocked, { min: 1, max: Math.min(4, stocked.length) })
                        .map((product) => ({
                            product,
                            quantity: faker.number.int({ min: 1, max: Math.min(20, onHand(source.id, product.id)) }),
                        }));
                    const managers = actorsFor(source.id, MANAGE);
                    const completedById = faker.helpers.arrayElement(managers);

                    const transfer = addTransfer({
                        status,
                        sourceId: source.id,
                        destinationId: destination.id,
                        lines,
                        createdById: faker.helpers.arrayElement(managers),
                        numberDate: plus(completedAt, -DAY),
                        startedAt: plus(completedAt, -faker.number.int({ min: 2, max: 30 }) * HOUR),
                        startedById: faker.helpers.arrayElement(managers),
                        completedAt,
                        completedById,
                    });
                    // the deduction and the addition happen together
                    for (const l of [...lines].sort((a, b) => a.product.id.localeCompare(b.product.id))) {
                        const ref = { type: "STOCK_TRANSFER" as const, id: transfer.id, reason: null };
                        post(source.id, l.product.id, -l.quantity, completedById, ref);
                        post(destination.id, l.product.id, l.quantity, completedById, ref);
                    }
                    return;
                }
                skippedEvents++;
            },
        });
        continue;
    }

    // the other statuses haven't moved any stock, so they can be built right away
    const source = faker.helpers.arrayElement(activeWarehouses);
    const destination = faker.helpers.arrayElement(activeWarehouses.filter((w) => w.id !== source.id));
    const managers = actorsFor(source.id, MANAGE);
    const lines = faker.helpers
        .arrayElements(activeProducts, { min: 1, max: 4 })
        .map((product) => ({ product, quantity: faker.number.int({ min: 1, max: 20 }) }));
    const started = status === "IN_PROGRESS" || (status === "CANCELLED" && faker.datatype.boolean());
    const startedAt = started ? notFuture(randomTime(-faker.number.int({ min: 0, max: 3 }))) : undefined;
    const cancelledAt = status === "CANCELLED" ? notFuture(plus(startedAt ?? randomTime(-faker.number.int({ min: 3, max: 20 })), 2 * HOUR)) : undefined;

    addTransfer({
        status,
        sourceId: source.id,
        destinationId: destination.id,
        lines,
        createdById: faker.helpers.arrayElement(managers),
        numberDate: startedAt ?? cancelledAt ?? randomTime(-faker.number.int({ min: 0, max: 3 })),
        startedAt,
        startedById: startedAt ? faker.helpers.arrayElement(managers) : undefined,
        cancelledAt,
        cancelledById: cancelledAt ? faker.helpers.arrayElement(managers) : undefined,
    });
}

// ---- manual stock operations ----

for (let i = 0; i < MANUAL_OP_COUNT; i++) {
    const at = randomTime(-faker.number.int({ min: 1, max: HISTORY_DAYS - 6 }));
    const kind = faker.helpers.weightedArrayElement<"IN" | "OUT" | "ADJUST">([
        { weight: 40, value: "IN" },
        { weight: 35, value: "OUT" },
        { weight: 25, value: "ADJUST" },
    ]);

    events.push({
        at: at.getTime(),
        run: () => {
            const warehouse = faker.helpers.arrayElement(activeWarehouses);
            const actorId = faker.helpers.arrayElement(actorsFor(warehouse.id, STOCK));

            if (kind === "IN") {
                const product = faker.helpers.arrayElement(activeProducts);
                post(warehouse.id, product.id, faker.number.int({ min: 5, max: 40 }), actorId, {
                    type: "MANUAL",
                    id: null,
                    reason: faker.helpers.arrayElement(IN_REASONS),
                });
                return;
            }

            const stocked = activeProducts.filter((p) => onHand(warehouse.id, p.id) >= 1);
            if (stocked.length === 0) {
                skippedEvents++;
                return;
            }
            const product = faker.helpers.arrayElement(stocked);
            const current = onHand(warehouse.id, product.id);

            if (kind === "OUT") {
                post(warehouse.id, product.id, -faker.number.int({ min: 1, max: Math.min(8, current) }), actorId, {
                    type: "MANUAL",
                    id: null,
                    reason: faker.helpers.arrayElement(OUT_REASONS),
                });
                return;
            }

            // an adjustment: a recount found more or less than the records said
            const delta = faker.datatype.boolean() ? faker.number.int({ min: 1, max: 5 }) : -faker.number.int({ min: 1, max: Math.min(5, current) });
            post(warehouse.id, product.id, delta, actorId, {
                type: "MANUAL",
                id: null,
                reason: `Cycle count correction (counted ${current + delta})`,
            });
        },
    });
}

// ---- run everything that changes stock, oldest first ----

events.sort((a, b) => a.at - b.at);
for (const event of events) {
    clock = new Date(event.at);
    event.run();
}

// the write-offs below happen "just now"
clock = new Date(NOW - 2 * HOUR);

// ---- recent write-offs, so the dashboard has some out-of-stock and low-stock items to show ----

const inStock = faker.helpers.shuffle([...balance.entries()].filter(([, qty]) => qty > 0));
const [outPairs, lowPairs] = [inStock.slice(0, 5), inStock.slice(5, 14)];

for (const [key, qty] of outPairs) {
    const [warehouseId, productId] = key.split(":");
    post(warehouseId, productId, -qty, faker.helpers.arrayElement(actorsFor(warehouseId, STOCK)), {
        type: "MANUAL",
        id: null,
        reason: "Written off after damage inspection",
    });
}
for (const [key, qty] of lowPairs) {
    const [warehouseId, productId] = key.split(":");
    const target = faker.number.int({ min: 1, max: minimumFor(warehouseId, productId) });
    if (qty <= target) continue;
    post(warehouseId, productId, target - qty, faker.helpers.arrayElement(actorsFor(warehouseId, STOCK)), {
        type: "MANUAL",
        id: null,
        reason: "Stock pulled for quality check",
    });
}

// ---- inventory rows: whatever was stocked, plus a few products with a minimum set but nothing in stock yet ----

for (let k = 0; k < 10; k++) {
    const warehouse = faker.helpers.arrayElement(activeWarehouses);
    const product = faker.helpers.arrayElement(activeProducts);
    if (!balance.has(pairKey(warehouse.id, product.id))) {
        balance.set(pairKey(warehouse.id, product.id), 0);
    }
}
const inventoryRows = [...balance.entries()].map(([key, quantity]) => {
    const [warehouseId, productId] = key.split(":");
    return { id: randomUUID(), warehouseId, productId, quantity, minimumStock: minimumFor(warehouseId, productId) };
});

// ---------- created/updated timestamps ----------
// the contract fills createdAt and updatedAt with the moment of insertion unless a value is given, so they're worked out here
// from the dates the records already carry: products and warehouses exist before anything is ordered from them, a document
// is created shortly before it is first acted on, and updatedAt is the last time anything happened to it

const minutes = (n: number) => n * 60 * 1000;
const latest = (...dates: (Date | null | undefined)[]): Date =>
    new Date(Math.max(...dates.filter((d): d is Date => d instanceof Date).map((d) => d.getTime())));

// created some time in the given range of days ago (master data is never edited, so it was last updated when it was created)
function masterTimes(fromDaysAgo: number, toDaysAgo: number) {
    const createdAt = randomTime(-faker.number.int({ min: toDaysAgo, max: fromDaysAgo }));
    return { createdAt, updatedAt: createdAt };
}

// the day a document number carries (PO-20261014-K7Q2M9) at a random working time
function numberDay(number: string): Date {
    const day = number.split("-")[1];
    const d = new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}T00:00:00.000Z`);
    d.setUTCHours(faker.number.int({ min: 9, max: 17 }), faker.number.int({ min: 0, max: 59 }));
    return d;
}

// when a document was created: on the day its number says, and shortly before it was first acted on
function createdBefore(number: string, firstAction: Date | null): Date {
    const byNumber = numberDay(number);
    const created = firstAction
        ? new Date(Math.min(byNumber.getTime(), firstAction.getTime() - minutes(faker.number.int({ min: 5, max: 45 }))))
        : byNumber;
    return new Date(Math.min(created.getTime(), NOW - HOUR));
}

// users and warehouses came first, then categories and suppliers, then products
const userStamps = new Map(userSeeds.map((u) => [u.id, masterTimes(200, 180)]));
const stampedWarehouses = warehouses.map((w) => ({ ...w, ...masterTimes(200, 180) }));
const stampedCategories = categories.map((c) => ({ ...c, ...masterTimes(180, 160) }));
const stampedSuppliers = suppliers.map((s) => ({ ...s, ...masterTimes(180, 160) }));
const stampedProducts = products.map((p) => ({ ...p, ...masterTimes(160, 120) }));

// purchase orders, and their items (which are created along with the order)
const poStamps = new Map<string, { createdAt: Date; updatedAt: Date }>();
const stampedPoRows = poRows.map((o) => {
    const createdAt = createdBefore(o.orderNumber, o.sentAt ?? o.cancelledAt);
    const updatedAt = latest(createdAt, o.sentAt, o.approvedAt, o.receivedAt, o.paidAt, o.cancelledAt);
    poStamps.set(o.id, { createdAt, updatedAt });
    return { ...o, createdAt, updatedAt };
});
const stampedPoItems = poItemRows.map((i) => {
    const { createdAt } = poStamps.get(i.purchaseOrderId)!;
    return { ...i, createdAt, updatedAt: createdAt };
});

// sales orders, their items, and their invoices (an invoice is created when its order is confirmed)
const soStamps = new Map<string, { createdAt: Date; updatedAt: Date }>();
const stampedSoRows = soRows.map((o) => {
    const createdAt = createdBefore(o.orderNumber, o.confirmedAt ?? o.cancelledAt);
    const updatedAt = latest(createdAt, o.confirmedAt, o.fulfilledAt, o.cancelledAt);
    soStamps.set(o.id, { createdAt, updatedAt });
    return { ...o, createdAt, updatedAt };
});
const stampedSoItems = soItemRows.map((i) => {
    const { createdAt } = soStamps.get(i.salesOrderId)!;
    return { ...i, createdAt, updatedAt: createdAt };
});
const confirmedAtOf = new Map(soRows.map((o) => [o.id, o.confirmedAt]));
const stampedInvoices = invoiceRows.map((inv) => {
    const createdAt = confirmedAtOf.get(inv.salesOrderId) ?? soStamps.get(inv.salesOrderId)!.createdAt;
    const updatedAt = latest(createdAt, inv.issuedAt, inv.paidAt, inv.voidedAt);
    return { ...inv, createdAt, updatedAt };
});

// transfers and their items
const transferStamps = new Map<string, { createdAt: Date; updatedAt: Date }>();
const stampedTransfers = transferRows.map((t) => {
    const createdAt = createdBefore(t.transferNumber, t.startedAt ?? t.cancelledAt);
    const updatedAt = latest(createdAt, t.startedAt, t.completedAt, t.cancelledAt);
    transferStamps.set(t.id, { createdAt, updatedAt });
    return { ...t, createdAt, updatedAt };
});
const stampedTransferItems = transferItemRows.map((i) => {
    const { createdAt } = transferStamps.get(i.stockTransferId)!;
    return { ...i, createdAt, updatedAt: createdAt };
});

// a customer is created shortly before their first order (or some time in the last months if they haven't ordered yet)
const firstOrderAt = new Map<string, Date>();
for (const o of stampedSoRows) {
    const current = firstOrderAt.get(o.customerId);
    if (!current || o.createdAt < current) firstOrderAt.set(o.customerId, o.createdAt);
}
const stampedCustomers = customers.map((c) => {
    const first = firstOrderAt.get(c.id);
    const createdAt = first
        ? new Date(first.getTime() - minutes(faker.number.int({ min: 5, max: 120 })))
        : randomTime(-faker.number.int({ min: 5, max: 100 }));
    return { ...c, createdAt, updatedAt: createdAt };
});

// an inventory row is created by the first stock change in that warehouse and updated by the latest one
const stampedInventory = inventoryRows.map((r) => {
    const times = pairTimes.get(pairKey(r.warehouseId, r.productId));
    const createdAt = times?.first ?? randomTime(-faker.number.int({ min: 30, max: 100 }));
    return { ...r, createdAt, updatedAt: times?.last ?? createdAt };
});

// ---------- the seed ----------

async function main() {
    // clear children before parents
    await db.orm.public.StockTransaction.where({}).deleteAll();
    await db.orm.public.Invoice.where({}).deleteAll();
    await db.orm.public.SalesOrderItem.where({}).deleteAll();
    await db.orm.public.SalesOrder.where({}).deleteAll();
    await db.orm.public.PurchaseOrderItem.where({}).deleteAll();
    await db.orm.public.PurchaseOrder.where({}).deleteAll();
    await db.orm.public.StockTransferItem.where({}).deleteAll();
    await db.orm.public.StockTransfer.where({}).deleteAll();
    await db.orm.public.WarehouseInventory.where({}).deleteAll();
    await db.orm.public.Product.where({}).deleteAll();
    await db.orm.public.Category.where({}).deleteAll();
    await db.orm.public.Supplier.where({}).deleteAll();
    await db.orm.public.Customer.where({}).deleteAll();
    await db.orm.public.WarehouseUser.where({}).deleteAll();
    await db.orm.public.Warehouse.where({}).deleteAll();
    await db.orm.public.User.where({}).deleteAll();

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

    // ---- users, warehouses, and assignments ----
    await insertAll(
        userSeeds.map((u, i) => ({
            id: u.id,
            email: u.email,
            passwordHash,
            fullName: u.name,
            phone: `555-02${String(i + 1).padStart(2, "0")}`,
            role: u.role,
            isActive: u.isActive,
            ...userStamps.get(u.id)!,
        })),
        (batch) => db.orm.public.User.createAll(batch)
    );
    await insertAll(stampedWarehouses, (batch) => db.orm.public.Warehouse.createAll(batch));
    await insertAll(
        [...assignedTo.entries()].flatMap(([userId, warehouseIds]) =>
            warehouseIds.map((warehouseId) => ({ id: randomUUID(), userId, warehouseId }))
        ),
        (batch) => db.orm.public.WarehouseUser.createAll(batch)
    );

    // ---- catalogs ----
    await insertAll(stampedCategories, (batch) => db.orm.public.Category.createAll(batch));
    await insertAll(stampedSuppliers, (batch) => db.orm.public.Supplier.createAll(batch));
    await insertAll(
        stampedProducts.map((p) => ({ ...p, imageUrl: null as string | null })),
        (batch) => db.orm.public.Product.createAll(batch)
    );
    await insertAll(stampedCustomers, (batch) => db.orm.public.Customer.createAll(batch));
    await insertAll(stampedInventory, (batch) => db.orm.public.WarehouseInventory.createAll(batch));

    // ---- purchase orders, then sales orders and their invoices, then transfers (parents before children) ----
    await insertAll(stampedPoRows, (batch) => db.orm.public.PurchaseOrder.createAll(batch));
    await insertAll(stampedPoItems, (batch) => db.orm.public.PurchaseOrderItem.createAll(batch));
    await insertAll(stampedSoRows, (batch) => db.orm.public.SalesOrder.createAll(batch));
    await insertAll(stampedSoItems, (batch) => db.orm.public.SalesOrderItem.createAll(batch));
    await insertAll(stampedInvoices, (batch) => db.orm.public.Invoice.createAll(batch));
    await insertAll(stampedTransfers, (batch) => db.orm.public.StockTransfer.createAll(batch));
    await insertAll(stampedTransferItems, (batch) => db.orm.public.StockTransferItem.createAll(batch));

    // ---- the stock transaction history, in the order the changes happened ----
    await insertAll(ledger, (batch) => db.orm.public.StockTransaction.createAll(batch));

    if (skippedEvents > 0) {
        console.warn(`${skippedEvents} sales orders, transfers, or stock changes were skipped because the stock wasn't there at the time`);
    }
    console.log("Data Seeded");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .then(() => process.exit(0)); // the DB client may keep the process alive otherwise