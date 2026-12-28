import type { SupplierOption, WarehouseOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  status: string;
  supplierId: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  suppliers: SupplierOption[];
  warehouses: WarehouseOption[];
};

export default function PurchaseOrderFilters({
  search,
  status,
  supplierId,
  warehouseId,
  startDate,
  endDate,
  suppliers,
  warehouses,
}: Props) {
  return (
    <SearchFilterForm
      action="/purchase-orders"
      formKey={`${search}-${status}-${supplierId}-${warehouseId}-${startDate}-${endDate}`}
      clearHref="/purchase-orders"
    >
      <TextField id="search" name="search" label="Search" placeholder="Order number" defaultValue={search} />

      <SelectField id="status" name="status" label="Status" defaultValue={status}>
        <option value="">All Statuses</option>
        <option value="DRAFT">Draft</option>
        <option value="PENDING">Pending</option>
        <option value="APPROVED">Approved</option>
        <option value="RECEIVED">Received</option>
        <option value="CANCELLED">Cancelled</option>
      </SelectField>

      <SelectField id="supplierId" name="supplierId" label="Supplier" defaultValue={supplierId}>
        <option value="">All Suppliers</option>
        {suppliers.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </SelectField>

      <SelectField id="warehouseId" name="warehouseId" label="Warehouse" defaultValue={warehouseId}>
        <option value="">All Warehouses</option>
        {warehouses.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </SelectField>

      <TextField id="startDate" name="startDate" type="date" label="Created from" defaultValue={startDate} />
      <TextField id="endDate" name="endDate" type="date" label="Created to" defaultValue={endDate} />
    </SearchFilterForm>
  );
}
