import type { WarehouseOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";
import type { ReportConfig } from "@/components/reports/reportConfig";

type Props = {
  config: ReportConfig;
  startDate: string;
  endDate: string;
  warehouseId: string;
  warehouses: WarehouseOption[];
};

export default function ReportFilters({ config, startDate, endDate, warehouseId, warehouses }: Props) {
  return (
    <SearchFilterForm
      action="/reports"
      formKey={`${config.slug}-${startDate}-${endDate}-${warehouseId}`}
      submitLabel="Run Report"
    >
      <input type="hidden" name="report" value={config.slug} />

      {config.kind === "period" && (
        <>
          <TextField id="startDate" name="startDate" type="date" label="From" defaultValue={startDate} />
          <TextField id="endDate" name="endDate" type="date" label="To" defaultValue={endDate} />
        </>
      )}

      <SelectField id="warehouseId" name="warehouseId" label="Warehouse" defaultValue={warehouseId}>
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
