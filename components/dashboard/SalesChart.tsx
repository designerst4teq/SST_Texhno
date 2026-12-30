"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatCompactINR, formatINR } from "@/lib/format";

interface MonthlyChartPoint {
  label: string;
  sales: number;
  collected: number;
  expenses: number;
  bills: number;
}

export function SalesChart({ data }: { data: MonthlyChartPoint[] }) {
  return (
    <div className="h-[290px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748b", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748b", fontSize: 11 }}
            tickFormatter={(v) => formatCompactINR(Number(v))}
            width={62}
          />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            contentStyle={{
              backgroundColor: "#0b192c",
              border: "none",
              borderRadius: "10px",
              color: "#fff",
              fontSize: "12px",
              boxShadow: "0 10px 25px rgba(11,25,44,0.25)",
            }}
            labelStyle={{ color: "#93c5fd", fontWeight: 700, marginBottom: 4 }}
            formatter={(value: number, name: string) => [formatINR(value), name]}
          />
          <Legend
            iconType="circle"
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
          />
          <Bar
            dataKey="sales"
            name="Total Sales"
            fill="#1d4ed8"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="collected"
            name="Collected"
            fill="#0b192c"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill="#60a5fa"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
