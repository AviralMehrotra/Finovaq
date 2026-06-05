"use client";

import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

interface DistributionPoint {
  name: string;
  value: number;
}

interface DistributionChartProps {
  data: DistributionPoint[];
  totalSpending: number;
}

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--primary)",
  "var(--accent)",
];

export default function DistributionChart({ data, totalSpending }: DistributionChartProps) {
  // Format currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(val);
  };

  const formatTotal = (val: number) => {
    if (val >= 1000) {
      return `$${(val / 1000).toFixed(1)}k`;
    }
    return `$${val}`;
  };

  const emptyData = data.length === 0;
  const chartData = emptyData ? [{ name: "No Expenses", value: 1 }] : data;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col h-[400px]">
      <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-1">Distribution</h3>
      <div className="flex-1 w-full flex flex-col items-center justify-center min-h-0 min-w-0 relative">
        <ResponsiveContainer width="100%" height={220} minWidth={0}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={65}
              outerRadius={85}
              paddingAngle={4}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={emptyData ? "#e2e8f0" : COLORS[index % COLORS.length]}
                  className="stroke-transparent outline-none"
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        {/* Centered Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-[-10px]">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
            Total
          </span>
          <span className="text-2xl font-black text-slate-800 dark:text-white">
            {formatTotal(totalSpending)}
          </span>
        </div>
      </div>

      {/* Categories list below */}
      <div className="mt-4 space-y-2.5 max-h-[120px] overflow-y-auto pr-1">
        {data.slice(0, 3).map((item, idx) => (
          <div key={item.name} className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center space-x-2">
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: COLORS[idx % COLORS.length] }}
              />
              <span className="text-slate-600 dark:text-zinc-400">{item.name}</span>
            </div>
            <span className="text-slate-800 dark:text-zinc-200">{formatCurrency(item.value)}</span>
          </div>
        ))}
        {data.length === 0 && (
          <p className="text-center text-xs font-semibold text-slate-400 dark:text-zinc-500 py-4">
            No expenses logged this month
          </p>
        )}
      </div>
    </div>
  );
}
