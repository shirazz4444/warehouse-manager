import DataTable, { type Column } from "@/components/ui/DataTable";
import { centsToUSD } from "@/lib/format";

type Item = {
  id: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice?: number;
};

type Props = {
  caption: string;
  items: Item[];
  showPrices?: boolean;
};

// the product lines of an order, invoice, or transfer (transfers have no prices)
export default function ItemsTable({ caption, items, showPrices = true }: Props) {
  const columns: Column<Item>[] = [
    { key: "productName", label: "Product" },
    { key: "productSku", label: "SKU", wrap: false },
    { key: "quantity", label: "Quantity", align: "right" },
    ...(showPrices
      ? ([
          {
            key: "unitPrice",
            label: "Unit price",
            align: "right",
            wrap: false,
            render: (i) => centsToUSD(i.unitPrice ?? 0),
          },
          {
            key: "lineTotal",
            label: "Line total",
            align: "right",
            wrap: false,
            render: (i) => centsToUSD((i.unitPrice ?? 0) * i.quantity),
          },
        ] satisfies Column<Item>[])
      : []),
  ];

  return <DataTable caption={caption} columns={columns} rows={items} rowKey={(i) => i.id} />;
}
