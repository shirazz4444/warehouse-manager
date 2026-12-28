import type { WarehouseOption } from "@/components/common/types";
import type { ProductOption } from "@/components/orders/LineItemEditor";
import { actionableWarehouseIds } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import { listProducts } from "@/services/productService";
import { listWarehouses } from "@/services/warehouseService";

// data that several pages need for select boxes, loaded the same way everywhere

// the active products, for the product pickers in order and transfer forms (the first 100 by name)
export async function loadProductOptions(session: Session): Promise<ProductOption[]> {
  const { items } = await listProducts(
    { isActive: true, sortBy: "name", sortDir: "asc", page: 1, limit: 100 },
    session,
  );
  return items.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    supplierId: p.supplierId,
    costPrice: p.costPrice,
    sellingPrice: p.sellingPrice,
  }));
}

// the active warehouses this user can see; with actionOnly, only the ones they can also act in
// (managers can see every warehouse, but only act in the ones they're assigned to)
export async function loadWarehouseOptions(
  session: Session,
  { actionOnly }: { actionOnly: boolean },
): Promise<WarehouseOption[]> {
  const [{ items }, actionable] = await Promise.all([
    listWarehouses({ isActive: true, page: 1, limit: 100 }, session),
    actionOnly ? actionableWarehouseIds(session) : null,
  ]);
  return items
    .filter((w) => actionable === null || actionable.includes(w.id))
    .map((w) => ({ id: w.id, name: w.name }));
}
