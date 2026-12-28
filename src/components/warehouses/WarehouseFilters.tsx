import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  isActive: string;
};

export default function WarehouseFilters({ search, isActive }: Props) {
  return (
    <SearchFilterForm action="/warehouses" formKey={`${search}-${isActive}`} clearHref="/warehouses">
      <TextField id="search" name="search" label="Search" placeholder="Name or address" defaultValue={search} />
      <SelectField id="isActive" name="isActive" label="Status" defaultValue={isActive}>
        <option value="">All</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </SelectField>
    </SearchFilterForm>
  );
}
