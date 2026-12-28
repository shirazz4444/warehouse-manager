import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  status: string;
  startDate: string;
  endDate: string;
};

export default function InvoiceFilters({ search, status, startDate, endDate }: Props) {
  return (
    <SearchFilterForm
      action="/invoices"
      formKey={`${search}-${status}-${startDate}-${endDate}`}
      clearHref="/invoices"
    >
      <TextField id="search" name="search" label="Search" placeholder="Invoice number" defaultValue={search} />

      <SelectField id="status" name="status" label="Status" defaultValue={status}>
        <option value="">All Statuses</option>
        <option value="DRAFT">Draft</option>
        <option value="ISSUED">Issued</option>
        <option value="PAID">Paid</option>
        <option value="VOID">Void</option>
      </SelectField>

      <TextField id="startDate" name="startDate" type="date" label="Created from" defaultValue={startDate} />
      <TextField id="endDate" name="endDate" type="date" label="Created to" defaultValue={endDate} />
    </SearchFilterForm>
  );
}
