import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import ProductActions from "@/components/products/ProductActions";
import ProductFilters from "@/components/products/ProductFilters";
import ProductFormDialog from "@/components/products/ProductFormDialog";
import ProductThumb from "@/components/products/ProductThumb";
import { centsToUSD } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { ROLES } from "@/lib/roleLabels";
import { listProductsSchema } from "@/schemas/product";
import { requireRole } from "@/services/authService";
import { listCategories } from "@/services/categoryService";
import { listProducts } from "@/services/productService";
import { listSuppliers } from "@/services/supplierService";

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole(...ROLES);
  const { filters, params, input } = await readFilters(listProductsSchema, searchParams);

  const isAdmin = session.role === "ADMIN";
  const canSeeSuppliers = isAdmin || session.role === "WAREHOUSE_MANAGER";
  const canSeeCost = session.role !== "SALES_STAFF";

  const [{ items, total, page, limit }, categories, suppliers] = await Promise.all([
    listProducts(filters, session),
    listCategories({}, session),
    canSeeSuppliers ? listSuppliers({ page: 1, limit: 100 }, session) : null,
  ]);

  const categoryOptions = categories.items.map((c) => ({ id: c.id, name: c.name }));
  const allSuppliers = suppliers?.items ?? [];
  const activeSupplierOptions = allSuppliers.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.companyName }));

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "name",
      label: "Product",
      width: 3,
      render: (p) => (
        <div className="flex items-center gap-3">
          <ProductThumb url={p.imageUrl} name={p.name} />
          <Link href={`/products/${p.id}`} className="font-medium text-primary hover:underline">
            {p.name}
          </Link>
        </div>
      ),
    },
    { key: "sku", label: "SKU", wrap: false },
    { key: "categoryName", label: "Category" },
    ...(canSeeSuppliers ? ([{ key: "supplierName", label: "Supplier" }] satisfies Column<Row>[]) : []),
    ...(canSeeCost
      ? ([
          {
            key: "costPrice",
            label: "Cost",
            align: "right",
            wrap: false,
            render: (p) => centsToUSD(p.costPrice),
          },
        ] satisfies Column<Row>[])
      : []),
    {
      key: "sellingPrice",
      label: "Price",
      align: "right",
      wrap: false,
      render: (p) => centsToUSD(p.sellingPrice),
    },
    {
      key: "totalStock",
      label: "Stock",
      align: "right",
      render: (p) => p.totalStock.toLocaleString("en-US"),
    },
    {
      key: "isActive",
      label: "Status",
      render: (p) => <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    ...(isAdmin
      ? ([
          {
            key: "actions",
            label: "Actions",
            width: "fit",
            render: (p) => (
              <ProductActions
                product={p}
                categories={categoryOptions}
                suppliers={supplierOptionsFor(p.supplierId, p.supplierName, activeSupplierOptions)}
              />
            ),
          },
        ] satisfies Column<Row>[])
      : []),
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Products</h1>
        {isAdmin && <ProductFormDialog mode="create" categories={categoryOptions} suppliers={activeSupplierOptions} />}
      </div>

      <Card>
        <ProductFilters
          search={input.search ?? ""}
          categoryId={input.categoryId ?? ""}
          supplierId={input.supplierId ?? ""}
          isActive={input.isActive ?? ""}
          sortBy={filters.sortBy}
          sortDir={filters.sortDir}
          categories={categoryOptions}
          suppliers={canSeeSuppliers ? allSuppliers.map((s) => ({ id: s.id, name: s.companyName })) : null}
          canSeeCost={canSeeCost}
        />
      </Card>

      <Card>
        <DataTable
          caption="Products"
          columns={columns}
          rows={items}
          rowKey={(p) => p.id}
          emptyMessage="No products found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/products" params={params} />
      </Card>
    </div>
  );
}

// the active suppliers, plus the product's own supplier even if it has since been deactivated
function supplierOptionsFor(
  supplierId: string,
  supplierName: string,
  active: { id: string; name: string }[],
) {
  return active.some((s) => s.id === supplierId) ? active : [...active, { id: supplierId, name: supplierName }];
}
