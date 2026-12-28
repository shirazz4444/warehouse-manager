import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  isActive: string;
};

export default function SupplierFilters({ search, isActive }: Props) {
  return (
    <SearchFilterForm action="/suppliers" formKey={`${search}-${isActive}`} clearHref="/suppliers">
      <TextField
        id="search"
        name="search"
        label="Search"
        placeholder="Company, contact, or email"
        defaultValue={search}
      />
      <SelectField id="isActive" name="isActive" label="Status" defaultValue={isActive}>
        <option value="">All</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </SelectField>
    </SearchFilterForm>
  );
}
