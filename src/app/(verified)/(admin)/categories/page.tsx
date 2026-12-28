import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import SearchBar from "@/components/ui/SearchBar";
import CategoryActions from "@/components/categories/CategoryActions";
import CategoryFormDialog from "@/components/categories/CategoryFormDialog";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listCategoriesSchema } from "@/schemas/category";
import { requireRole } from "@/services/authService";
import { listCategories } from "@/services/categoryService";


export default async function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN");
  const { filters } = await readFilters(listCategoriesSchema, searchParams);
  const { items } = await listCategories(filters, session);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    { key: "name", label: "Name" },
    { key: "skuPrefix", label: "SKU Prefix", wrap: false },
    { key: "description", label: "Description", render: (c) => c.description ?? "–" },
    { key: "productCount", label: "Products", align: "right" },
    {
      key: "actions",
      label: "Actions",
      width: "fit",
      render: (c) => <CategoryActions category={c} />,
    },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <CategoryFormDialog mode="create" />
      </div>

      <Card>
        <SearchBar action="/categories" search={filters.search ?? ""} placeholder="Name or SKU prefix" />
      </Card>

      <Card>
        <DataTable
          caption="Product categories"
          columns={columns}
          rows={items}
          rowKey={(c) => c.id}
          emptyMessage="No categories found."
        />
      </Card>
    </div>
  );
}
