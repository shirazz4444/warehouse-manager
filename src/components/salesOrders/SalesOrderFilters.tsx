import type { WarehouseOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  status: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  warehouses: WarehouseOption[];
};

export default function SalesOrderFilters({ search, status, warehouseId, startDate, endDate, warehouses }: Props) {
  return (
    <SearchFilterForm
      action="/sales-orders"
      formKey={`${search}-${status}-${warehouseId}-${startDate}-${endDate}`}
      clearHref="/sales-orders"
    >
      <TextField id="search" name="search" label="Search" placeholder="Order number" defaultValue={search} />

      <SelectField id="status" name="status" label="Status" defaultValue={status}>
        <option value="">All Statuses</option>
        <option value="PENDING">Pending</option>
        <option value="CONFIRMED">Confirmed</option>
        <option value="FULFILLED">Fulfilled</option>
        <option value="CANCELLED">Cancelled</option>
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
