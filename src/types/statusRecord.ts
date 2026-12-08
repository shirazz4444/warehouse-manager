import type { ID, ISODateTime } from './common';
import type { PurchaseOrderStatus } from './purchaseOrder';
import type { SalesOrderStatus } from './salesOrder';
import type { StockTransferStatus } from './stockTransfer';
import type { InvoiceStatus } from './invoice';

type StatusByReference = {
    PURCHASE_ORDER: PurchaseOrderStatus;
    SALES_ORDER: SalesOrderStatus;
    INVOICE: InvoiceStatus;
    STOCK_TRANSFER: StockTransferStatus;
};

/**
 * records are auto-generated whenever the status of an order, stock transfer, or invoice is changed by a user (either manually or implicitly)
 * does not record initial creation of objects
 */
export type StatusRecord = {
    [Category in keyof StatusByReference]: {
        id: ID;
        referenceType: Category;
        referenceId: ID; // ID of the changed object based on reference
        actorId: ID; // ID of the user that made/caused this change
        // newStatus and prevStatus should only be allowed to be statuses valid for the category, e.g. a PURCHASE_ORDER category means the statuses must pull from PurchaseOrderStatus
        newStatus: StatusByReference[Category];
        prevStatus: StatusByReference[Category];
        createdAt: ISODateTime;
        // records are automatically created and should not be editable, so no updatedAt
    };
}[keyof StatusByReference];