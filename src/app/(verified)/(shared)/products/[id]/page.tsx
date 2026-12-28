import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import DefinitionList from "@/components/ui/DefinitionList";
import KpiCard from "@/components/ui/KpiCard";
import StatusBadge from "@/components/ui/StatusBadge";
import ProductActions from "@/components/products/ProductActions";
import ProductImageDialog from "@/components/products/ProductImageDialog";
import ProductThumb from "@/components/products/ProductThumb";
import { NotFoundError } from "@/lib/apiResponse";
import { centsToUSD } from "@/lib/format";
import { ROLES } from "@/lib/roleLabels";
import { stockStatusOf } from "@/lib/stockStatus";
import { requireRole } from "@/services/authService";
import { listCategories } from "@/services/categoryService";
import { getProduct } from "@/services/productService";
import { listSuppliers } from "@/services/supplierService";

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...ROLES);
  const { id } = await params;

  const isAdmin = session.role === "ADMIN";
  const canSeeSuppliers = isAdmin || session.role === "WAREHOUSE_MANAGER";
  const canSeeCost = session.role !== "SALES_STAFF";

  const product = await getProduct(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  // the edit form needs the category and supplier lists, and only admins can edit
  let categories: { id: string; name: string }[] = [];
  let suppliers: { id: string; name: string }[] = [];
  if (isAdmin) {
    const [categoryList, supplierList] = await Promise.all([
      listCategories({}, session),
      listSuppliers({ page: 1, limit: 100 }, session),
    ]);
    categories = categoryList.items.map((c) => ({ id: c.id, name: c.name }));
    suppliers = supplierList.items
      .filter((s) => s.isActive || s.id === product.supplierId)
      .map((s) => ({ id: s.id, name: s.companyName }));
  }

  type Row = (typeof product.inventory)[number];
  const columns: Column<Row>[] = [
    {
      key: "warehouseName",
      label: "Warehouse",
      render: (r) => (
        <Link href={`/warehouses/${r.warehouseId}`} className="text-primary hover:underline">
          {r.warehouseName}
        </Link>
      ),
    },
    { key: "quantity", label: "Quantity", align: "right" },
    { key: "minimumStock", label: "Minimum", align: "right" },
    {
      key: "status",
      label: "Stock level",
      render: (r) => <StatusBadge status={stockStatusOf(r.quantity, r.minimumStock)} />,
    },
  ];

  return (
    <div className="content">
      <Link href="/products" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Products
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        {isAdmin && (
          <div className="flex flex-wrap items-start gap-3">
            <ProductImageDialog productId={product.id} productName={product.name} imageUrl={product.imageUrl} />
            <ProductActions
              product={product}
              categories={categories}
              suppliers={suppliers}
              redirectAfterDelete="/products"
            />
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <Card>
          <ProductThumb url={product.imageUrl} name={product.name} size={200} />
        </Card>
        <Card title="Details">
          <DefinitionList
            items={[
              { label: "SKU", value: product.sku },
              { label: "Barcode", value: product.barcode ?? "–" },
              { label: "Category", value: product.categoryName },
              ...(canSeeSuppliers
                ? [
                    {
                      label: "Supplier",
                      value: (
                        <Link href={`/suppliers/${product.supplierId}`} className="text-primary hover:underline">
                          {product.supplierName}
                        </Link>
                      ),
                    },
                  ]
                : []),
              ...(canSeeCost ? [{ label: "Cost price", value: centsToUSD(product.costPrice) }] : []),
              { label: "Selling price", value: centsToUSD(product.sellingPrice) },
              { label: "Description", value: product.description ?? "–" },
              {
                label: "Status",
                value: <StatusBadge status={product.isActive ? "ACTIVE" : "INACTIVE"} />,
              },
            ]}
          />
        </Card>
      </div>

      <KpiCard
        label="Total Stock"
        value={product.totalStock.toLocaleString("en-US")}
        icon={Boxes}
        hint={session.role === "INVENTORY_STAFF" ? "In your assigned warehouses" : "Across all warehouses"}
      />

      <Card title="Stock by Warehouse">
        <DataTable
          caption={`Stock of ${product.name} by warehouse`}
          columns={columns}
          rows={product.inventory}
          rowKey={(r) => r.warehouseId}
          emptyMessage="This product isn't stocked in any warehouse yet."
        />
      </Card>
    </div>
  );
}
