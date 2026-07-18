import { getDashboardStatsAction } from "@/app/actions/expense";
import SpendingChart from "./_components/spending-chart";
import DistributionChart from "./_components/distribution-chart";
import { Card } from "@/components/ui/card";
import { ArrowUpRight, ArrowDownRight, Calendar, ShoppingBag, CreditCard, ShieldAlert } from "lucide-react";
import { formatCurrency as formatCurrencyUtil } from "@/lib/currency";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const stats = await getDashboardStatsAction();

  const currency = stats.currency || "USD";

  const formatCurrency = (val: number) => {
    return formatCurrencyUtil(val, currency);
  };

  const isSavingOnTrack = stats.budgetAmount > 0 ? stats.totalSpending <= stats.budgetAmount : true;
  const isSpendingUp = stats.spendingChangePercent > 0;
  const isDailyUp = stats.avgDailyChangePercent > 0;

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Good evening, {stats.userName}
          </h2>
          <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1">
            Here's what happened with your wealth this {stats.monthName}.
          </p>
        </div>

        {/* Forecast Banner */}
        <div className="bg-primary dark:bg-primary/95 text-white rounded-3xl p-5 shadow-lg shadow-primary/10 flex items-center space-x-4 max-w-sm border border-primary/20">
          <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
            <Calendar className="h-5 w-5 text-primary-foreground/80" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-black tracking-widest text-primary-foreground/90">
              {stats.monthName} Forecast
            </p>
            <p className="text-sm font-bold mt-0.5">
              {stats.budgetAmount === 0 ? (
                "Set a budget to track savings!"
              ) : isSavingOnTrack ? (
                <>
                  On track to save{" "}
                  <span className="font-extrabold text-accent">{formatCurrency(stats.budgetRemaining)}</span>
                </>
              ) : (
                <>
                  Exceeded budget by{" "}
                  <span className="font-extrabold text-red-300">
                    {formatCurrency(stats.totalSpending - stats.budgetAmount)}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1: Total Spending */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-start">
            <div className="h-10 w-10 rounded-2xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-primary" />
            </div>
            <div
              className={`flex items-center space-x-0.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                isSpendingUp
                  ? "bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400"
                  : "bg-accent/10 text-accent dark:bg-accent/20"
              }`}
            >
              {isSpendingUp ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              <span>{Math.abs(Math.round(stats.spendingChangePercent))}%</span>
            </div>
          </div>
          <div>
            <p className="text-xs uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
              Total Spending
            </p>
            <p className="text-2xl font-black text-slate-800 dark:text-white mt-1">
              {formatCurrency(stats.totalSpending)}
            </p>
          </div>
        </Card>

        {/* Card 2: Budget Remaining */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-start">
            <div className="h-10 w-10 rounded-2xl bg-accent/10 dark:bg-accent/20 flex items-center justify-center">
              <ShoppingBag className="h-5 w-5 text-accent" />
            </div>
            <div className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 text-xs font-bold">
              {Math.round(stats.budgetUsedPercent)}% used
            </div>
          </div>
          <div>
            <p className="text-xs uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
              Budget Remaining
            </p>
            <p className="text-2xl font-black text-slate-800 dark:text-white mt-1">
              {stats.budgetAmount === 0 ? "N/A" : formatCurrency(stats.budgetRemaining)}
            </p>
          </div>
        </Card>

        {/* Card 3: Highest Category */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-start">
            <div className="h-10 w-10 rounded-2xl bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 text-xs font-bold">
              Top Outflow
            </div>
          </div>
          <div>
            <p className="text-xs uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
              Highest Category
            </p>
            <p className="text-lg font-black text-slate-800 dark:text-white mt-1 truncate">
              {stats.highestCategory.name}
            </p>
            {stats.highestCategory.amount > 0 && (
              <p className="text-xs font-bold text-slate-400 dark:text-zinc-500 mt-0.5">
                {formatCurrency(stats.highestCategory.amount)} spent
              </p>
            )}
          </div>
        </Card>

        {/* Card 4: Avg Daily Spend */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-start">
            <div className="h-10 w-10 rounded-2xl bg-secondary/15 dark:bg-secondary/25 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-secondary dark:text-secondary-foreground" />
            </div>
            <div
              className={`flex items-center space-x-0.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                isDailyUp
                  ? "bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400"
                  : "bg-accent/10 text-accent dark:bg-accent/20"
              }`}
            >
              {isDailyUp ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              <span>{Math.abs(Math.round(stats.avgDailyChangePercent))}%</span>
            </div>
          </div>
          <div>
            <p className="text-xs uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
              Avg Daily Spend
            </p>
            <p className="text-2xl font-black text-slate-800 dark:text-white mt-1">
              {formatCurrency(stats.avgDailySpend)}
            </p>
          </div>
        </Card>
      </div>

      {/* Charts Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <SpendingChart
            data={stats.chartData}
            currentMonth={stats.monthName}
            prevMonth={stats.prevMonthName}
            currency={currency}
          />
        </div>

        {/* Category Donut Chart */}
        <div className="lg:col-span-4">
          <DistributionChart data={stats.distribution} totalSpending={stats.totalSpending} currency={currency} />
        </div>
      </div>
    </div>
  );
}
