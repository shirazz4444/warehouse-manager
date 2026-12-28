import type { WarehouseOption } from "@/components/common/types";
import type { StockProduct } from "@/components/stock/StockOperationDialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  warehouseId: string;
  productId: string;
  transactionType: string;
  referenceType: string;
  startDate: string;
  endDate: string;
  warehouses: WarehouseOption[];
  products: StockProduct[];
};

// filters for the movement history
export default function StockFilters({
  warehouseId,
  productId,
  transactionType,
  referenceType,
  startDate,
  endDate,
  warehouses,
  products,
}: Props) {
  return (
    <SearchFilterForm
      action="/stock"
      formKey={`${warehouseId}-${productId}-${transactionType}-${referenceType}-${startDate}-${endDate}`}
      clearHref="/stock"
    >
      <SelectField id="warehouseId" name="warehouseId" label="Warehouse" defaultValue={warehouseId}>
        <option value="">All Warehouses</option>
        {warehouses.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </SelectField>

      <SelectField id="productId" name="productId" label="Product" defaultValue={productId}>
        <option value="">All Products</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </SelectField>

      <SelectField id="transactionType" name="transactionType" label="Direction" defaultValue={transactionType}>
        <option value="">In and out</option>
        <option value="IN">Stock in</option>
        <option value="OUT">Stock out</option>
      </SelectField>

      <SelectField id="referenceType" name="referenceType" label="Source" defaultValue={referenceType}>
        <option value="">All sources</option>
        <option value="MANUAL">Manual</option>
        <option value="PURCHASE_ORDER">Purchase order</option>
        <option value="SALES_ORDER">Sales order</option>
        <option value="STOCK_TRANSFER">Transfer</option>
      </SelectField>

      <TextField id="startDate" name="startDate" type="date" label="From" defaultValue={startDate} />
      <TextField id="endDate" name="endDate" type="date" label="To" defaultValue={endDate} />
    </SearchFilterForm>
  );
}
