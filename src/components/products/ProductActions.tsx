"use client";

import ActionButton from "@/components/ui/ActionButton";
import type { CategoryOption, SupplierOption } from "@/components/common/types";
import ProductFormDialog, {
  type ProductItem,
} from "@/components/products/ProductFormDialog";

type Props = {
  product: ProductItem & { isActive: boolean };
  categories: CategoryOption[];
  suppliers: SupplierOption[];
  redirectAfterDelete?: string;
};

// edit, activate/deactivate, and delete (a product with any order, transfer, or stock history can only be deactivated)
export default function ProductActions({
  product,
  categories,
  suppliers,
  redirectAfterDelete,
}: Props) {
  return (
    <div className="flex flex-col items-stretch gap-1">
      <ProductFormDialog
        mode="edit"
        product={product}
        categories={categories}
        suppliers={suppliers}
      />
      <ActionButton
        fullWidth
        label={product.isActive ? "Deactivate" : "Activate"}
        url={`/api/products/${encodeURIComponent(product.id)}`}
        method="PATCH"
        body={{ isActive: !product.isActive }}
        variant={product.isActive ? "destructive" : "constructive"}
        size="xs"
      />
      <ActionButton
        fullWidth
        label="Delete"
        busyLabel="Deleting..."
        url={`/api/products/${encodeURIComponent(product.id)}`}
        method="DELETE"
        variant="destructive"
        size="xs"
        redirectTo={redirectAfterDelete}
        confirm={{
          title: `Delete ${product.name}`,
          message:
            "Delete this product? This only works for products with no order, transfer, or stock history, and no stock on hand. Otherwise, deactivate it instead.",
          confirmLabel: "Yes, delete",
        }}
      />
    </div>
  );
}
