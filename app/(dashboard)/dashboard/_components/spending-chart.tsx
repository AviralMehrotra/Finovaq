"use client";

import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface ChartDataPoint {
  dayLabel: string;
  dayIndex: number;
  current: number;
  previous: number;
}

import { formatCurrency } from "@/lib/currency";

interface SpendingChartProps {
  data: ChartDataPoint[];
  currentMonth: string;
  prevMonth: string;
  currency?: string;
}

export default function SpendingChart({ data, currentMonth, prevMonth, currency = "USD" }: SpendingChartProps) {
  const [selectedMonth, setSelectedMonth] = useState<"current" | "previous">("current");

  // Format currency in tooltips
  const displayPrice = (val: number) => {
    return formatCurrency(val, currency);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col h-[400px]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white text-lg">Spending Architecture</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Monthly outflow visualization</p>
        </div>

        {/* Toggle Pills */}
        <div className="flex space-x-1.5 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
          <button
            onClick={() => setSelectedMonth("current")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              selectedMonth === "current"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {currentMonth}
          </button>
          <button
            onClick={() => setSelectedMonth("previous")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              selectedMonth === "previous"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {prevMonth}
          </button>
        </div>
      </div>

      <div className="flex-1 w-full min-h-0 min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorPrevious" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.3)" />
            <XAxis
              dataKey="dayIndex"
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
                  const dataPoint = payload[0].payload as ChartDataPoint;
                  return (
                    <div className="bg-white/95 dark:bg-zinc-950/95 border border-slate-200 dark:border-zinc-800 p-3 rounded-xl shadow-lg backdrop-blur-sm text-xs space-y-1">
                      <p className="font-bold text-slate-800 dark:text-zinc-200">{dataPoint.dayLabel}</p>
                      <p className="text-primary font-semibold">
                        Spending: {displayPrice(selectedMonth === "current" ? dataPoint.current : dataPoint.previous)}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area
              type="monotone"
              dataKey={selectedMonth === "current" ? "current" : "previous"}
              stroke="var(--primary)"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#colorCurrent)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
