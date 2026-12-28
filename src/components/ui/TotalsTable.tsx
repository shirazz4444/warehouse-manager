import { centsToUSD, formatRate } from "@/lib/format";

type Props = {
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
};

// the money breakdown shown under the items of an order or invoice
export default function TotalsTable({
  subtotal,
  discountRate,
  discountAmount,
  taxRate,
  taxAmount,
  total,
}: Props) {
  return (
    <dl className="ml-auto grid max-w-sm grid-cols-[1fr_auto] gap-x-8 gap-y-1 text-right tabular-nums">
      <dt className="text-left text-muted-foreground">Subtotal</dt>
      <dd>{centsToUSD(subtotal)}</dd>
      <dt className="text-left text-muted-foreground">Discount ({formatRate(discountRate)})</dt>
      <dd>{discountAmount > 0 ? `-${centsToUSD(discountAmount)}` : centsToUSD(0)}</dd>
      <dt className="text-left text-muted-foreground">Tax ({formatRate(taxRate)})</dt>
      <dd>{centsToUSD(taxAmount)}</dd>
      <dt className="border-t border-border pt-2 text-left font-semibold">Total</dt>
      <dd className="border-t border-border pt-2 font-semibold">{centsToUSD(total)}</dd>
    </dl>
  );
}
