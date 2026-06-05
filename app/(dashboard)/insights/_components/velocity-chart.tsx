"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface VelocityPoint {
  month: string;
  spending: number;
}

import { formatCurrency } from "@/lib/currency";

interface VelocityChartProps {
  data: VelocityPoint[];
  currency?: string;
}

const COLORS = {
  default: "var(--secondary)",
  latest: "var(--primary)",
};

export default function VelocityChart({ data, currency = "USD" }: VelocityChartProps) {
  // Format currency
  const displayPrice = (val: number) => {
    return formatCurrency(val, currency);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col h-[350px] w-full">
      <div>
        <h3 className="font-bold text-slate-900 dark:text-white text-lg">Spending Velocity</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">Monthly expenditure trajectory</p>
      </div>

      <div className="flex-1 w-full min-h-0 min-w-0 mt-6">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.3)" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={12}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={12}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(val) => {
                return formatCurrency(val, currency).split(".")[0];
              }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const dataPoint = payload[0].payload as VelocityPoint;
                  return (
                    <div className="bg-white/95 dark:bg-zinc-950/95 border border-slate-200 dark:border-zinc-800 p-3 rounded-xl shadow-lg backdrop-blur-sm text-xs space-y-1">
                      <p className="font-bold text-slate-800 dark:text-zinc-200">{dataPoint.month}</p>
                      <p className="text-primary font-semibold">
                        Spent: {displayPrice(dataPoint.spending)}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="spending" radius={[6, 6, 0, 0]} maxBarSize={45}>
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={index === data.length - 1 ? COLORS.latest : COLORS.default}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
