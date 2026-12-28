import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  action: string;
  search: string;
  placeholder: string;
};

// a search-only filter bar, for list pages that don't need any other filter
export default function SearchBar({ action, search, placeholder }: Props) {
  return (
    <SearchFilterForm action={action} formKey={search} submitLabel="Search" clearHref={action}>
      <TextField
        id="search"
        name="search"
        label="Search"
        placeholder={placeholder}
        defaultValue={search}
      />
    </SearchFilterForm>
  );
}
