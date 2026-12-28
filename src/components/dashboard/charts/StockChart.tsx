"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import BaseChart from "@/components/dashboard/charts/BaseChart";

type Point = { label: string; totalStock: number };

// units in stock per category or per warehouse
export default function StockChart({ data, noun }: { data: Point[]; noun: string }) {
  const hasData = data.some((p) => p.totalStock !== 0);
  const summary = data.map((p) => `${p.label} ${p.totalStock.toLocaleString("en-US")}`).join(", ");

  return (
    <BaseChart
      dataAvailable={hasData}
      emptyMessage="There's no stock yet."
      ariaLabel={`Bar chart of units in stock by ${noun}: ${summary}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" interval={0} tick={{ fontSize: 12 }} />
          <YAxis width="auto" />
          <Tooltip formatter={(value) => [Number(value).toLocaleString("en-US"), "Units"]} />
          <Bar dataKey="totalStock" fill="var(--primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </BaseChart>
  );
}
