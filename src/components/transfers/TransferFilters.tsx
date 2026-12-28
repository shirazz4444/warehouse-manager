import type { WarehouseOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  status: string;
  warehouseId: string;
  warehouses: WarehouseOption[];
};

export default function TransferFilters({ search, status, warehouseId, warehouses }: Props) {
  return (
    <SearchFilterForm action="/transfers" formKey={`${search}-${status}-${warehouseId}`} clearHref="/transfers">
      <TextField id="search" name="search" label="Search" placeholder="Transfer number" defaultValue={search} />

      <SelectField id="status" name="status" label="Status" defaultValue={status}>
        <option value="">All Statuses</option>
        <option value="DRAFT">Draft</option>
        <option value="IN_PROGRESS">In progress</option>
        <option value="COMPLETED">Completed</option>
        <option value="CANCELLED">Cancelled</option>
      </SelectField>

      <SelectField id="warehouseId" name="warehouseId" label="Warehouse (either end)" defaultValue={warehouseId}>
        <option value="">All Warehouses</option>
        {warehouses.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </SelectField>
    </SearchFilterForm>
  );
}
