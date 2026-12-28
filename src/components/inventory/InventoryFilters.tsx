import type { WarehouseOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  warehouseId: string;
  status: string;
  warehouses: WarehouseOption[];
};

export default function InventoryFilters({ search, warehouseId, status, warehouses }: Props) {
  return (
    <SearchFilterForm action="/inventory" formKey={`${search}-${warehouseId}-${status}`} clearHref="/inventory">
      <TextField id="search" name="search" label="Search" placeholder="Product name or SKU" defaultValue={search} />

      <SelectField id="warehouseId" name="warehouseId" label="Warehouse" defaultValue={warehouseId}>
        <option value="">All Warehouses</option>
        {warehouses.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </SelectField>

      <SelectField id="status" name="status" label="Stock level" defaultValue={status}>
        <option value="">All</option>
        <option value="alert">Low or out of stock</option>
        <option value="low">Low stock only</option>
        <option value="out">Out of stock only</option>
      </SelectField>
    </SearchFilterForm>
  );
}
