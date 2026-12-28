"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import BaseChart from "@/components/dashboard/charts/BaseChart";
import { centsToUSDWhole } from "@/lib/format";

type Point = { month: string; revenue: number; costs: number };

const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

// revenue (paid invoices) next to costs (paid purchase orders), month by month
export default function TrendChart({ data }: { data: Point[] }) {
  const hasData = data.some((p) => p.revenue !== 0 || p.costs !== 0);
  const summary = data
    .map((p) => `${monthLabel(p.month)}: revenue ${centsToUSDWhole(p.revenue)}, costs ${centsToUSDWhole(p.costs)}`)
    .join("; ");

  return (
    <BaseChart
      dataAvailable={hasData}
      emptyMessage="No payments have been recorded in this period."
      ariaLabel={`Bar chart of monthly revenue and costs. ${summary}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" tickFormatter={monthLabel} />
          <YAxis tickFormatter={(v) => centsToUSDWhole(Math.round(Number(v)))} width="auto" />
          <Tooltip
            labelFormatter={(m) => monthLabel(String(m))}
            formatter={(value, name) => [centsToUSDWhole(Math.round(Number(value))), String(name)]}
          />
          <Legend />
          <Bar dataKey="revenue" name="Revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="costs" name="Costs" fill="var(--warning)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </BaseChart>
  );
}
