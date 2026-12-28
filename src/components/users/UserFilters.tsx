import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";
import { ROLES, ROLE_LABELS } from "@/lib/roleLabels";

type Props = {
  search: string;
  role: string;
  isActive: string;
};

export default function UserFilters({ search, role, isActive }: Props) {
  return (
    <SearchFilterForm action="/users" formKey={`${search}-${role}-${isActive}`} clearHref="/users">
      <TextField id="search" name="search" label="Search" placeholder="Name or email" defaultValue={search} />

      <SelectField id="role" name="role" label="Role" defaultValue={role}>
        <option value="">All Roles</option>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </SelectField>

      <SelectField id="isActive" name="isActive" label="Status" defaultValue={isActive}>
        <option value="">All</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </SelectField>
    </SearchFilterForm>
  );
}
