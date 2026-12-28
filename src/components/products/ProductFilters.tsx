import type { CategoryOption, SupplierOption } from "@/components/common/types";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import SearchFilterForm from "@/components/ui/SearchFilterForm";

type Props = {
  search: string;
  categoryId: string;
  supplierId: string;
  isActive: string;
  sortBy: string;
  sortDir: string;
  categories: CategoryOption[];
  suppliers: SupplierOption[] | null; // only admins and managers can see suppliers
  canSeeCost: boolean;
};

export default function ProductFilters({
  search,
  categoryId,
  supplierId,
  isActive,
  sortBy,
  sortDir,
  categories,
  suppliers,
  canSeeCost,
}: Props) {
  return (
    <SearchFilterForm
      action="/products"
      formKey={`${search}-${categoryId}-${supplierId}-${isActive}-${sortBy}-${sortDir}`}
      clearHref="/products"
    >
      <TextField id="search" name="search" label="Search" placeholder="Name, SKU, or barcode" defaultValue={search} />

      <SelectField id="categoryId" name="categoryId" label="Category" defaultValue={categoryId}>
        <option value="">All Categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </SelectField>

      {suppliers && (
        <SelectField id="supplierId" name="supplierId" label="Supplier" defaultValue={supplierId}>
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
      )}

      <SelectField id="isActive" name="isActive" label="Status" defaultValue={isActive}>
        <option value="">All</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </SelectField>

      <SelectField id="sortBy" name="sortBy" label="Sort by" defaultValue={sortBy}>
        <option value="name">Name</option>
        <option value="sku">SKU</option>
        {canSeeCost && <option value="costPrice">Cost price</option>}
        <option value="sellingPrice">Selling price</option>
        <option value="createdAt">Date added</option>
      </SelectField>

      <SelectField id="sortDir" name="sortDir" label="Order" defaultValue={sortDir}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </SelectField>
    </SearchFilterForm>
  );
}
