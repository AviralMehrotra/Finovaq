import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getInsightsStatsAction } from "@/app/actions/expense";
import VelocityChart from "./_components/velocity-chart";
import { Card } from "@/components/ui/card";
import { Sparkles, TrendingUp, HelpCircle, ArrowUpRight } from "lucide-react";
import { formatCurrency as formatCurrencyUtil } from "@/lib/currency";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const stats = await getInsightsStatsAction();

  const currency = stats.currency || "USD";

  const formatCurrency = (val: number) => {
    return formatCurrencyUtil(val, currency);
  };

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div>
        <span className="text-[10px] uppercase font-bold tracking-widest text-primary">
          Financial Intelligence
        </span>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
          Insights &amp; Trends
        </h2>
      </div>

      {/* Main Charts & Anomalies Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Spending Velocity bar chart */}
        <div className="lg:col-span-8 flex">
          <VelocityChart data={stats.velocityData} currency={currency} />
        </div>

        {/* Anomaly Detection Card */}
        <div className="lg:col-span-4 flex">
          <Card className="bg-primary border-none text-white rounded-3xl p-6 shadow-xl shadow-primary/10 flex flex-col justify-between w-full">
            <div>
              <span className="text-[10px] uppercase font-black tracking-widest text-primary-foreground/80">
                Anomaly Detection
              </span>
              <h3 className="text-xl font-bold mt-2">
                Unusual Activity in "{stats.anomaly.categoryName}"
              </h3>
              <p className="text-4xl font-black mt-4 leading-none">
                +{stats.anomaly.increasePercent}%
              </p>
              <p className="text-xs text-primary-foreground/90 font-bold mt-1.5">vs. last month</p>
            </div>

            <div className="mt-8 space-y-3 pt-4 border-t border-white/10">
              <div className="flex justify-between text-xs font-semibold text-primary-foreground/90">
                <span>Top Cause</span>
                <span className="text-white font-bold">{stats.anomaly.categoryName} (Frequent)</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-primary-foreground/90">
                <span>Potential Savings</span>
                <span className="text-accent font-bold">
                  {formatCurrency(stats.anomaly.difference)}/mo.
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom Insights Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Side Tips */}
        <div className="lg:col-span-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Predictive Forecast Card */}
            <Card className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="h-10 w-10 bg-primary/10 dark:bg-primary/20 rounded-2xl flex items-center justify-center">
                  <TrendingUp className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">
                    Predictive Forecast
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 font-medium leading-relaxed">
                    {stats.forecast.overBudget ? (
                      <>
                        Based on current trajectory, you are projected to exceed your dining budget by{" "}
                        <span className="font-bold text-primary">
                          {formatCurrency(stats.forecast.overAmount)}
                        </span>{" "}
                        this month.
                      </>
                    ) : (
                      "Based on your current trajectory, you are projected to stay well within your monthly budget limits."
                    )}
                  </p>
                </div>
              </div>
              <div>
                <button className="px-4 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold rounded-xl transition-all border border-slate-200 dark:border-zinc-700">
                  REBALANCE
                </button>
              </div>
            </Card>

            {/* Saving Opportunity Card */}
            <Card className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="h-10 w-10 bg-accent/10 dark:bg-accent/30 rounded-2xl flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-accent" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">
                    Saving Opportunity
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 font-medium leading-relaxed">
                    Switching to an annual subscription for "CloudSync" could save you{" "}
                    <span className="font-bold text-accent">$45/year</span> starting
                    next cycle.
                  </p>
                </div>
              </div>
              <div>
                <button className="flex items-center space-x-1.5 text-xs font-bold text-accent hover:underline">
                  <span>VIEW DETAILS</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          </div>
        </div>

        {/* Right Side Category Breakdown */}
        <div className="lg:col-span-4 flex">
          <Card className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col w-full">
            <h3 className="font-bold text-slate-900 dark:text-white text-md mb-6">Category Breakdown</h3>
            
            <div className="flex-1 space-y-5 overflow-y-auto max-h-[220px] pr-1">
              {stats.breakdown.map((item) => (
                <div key={item.name} className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                    <span>{item.name}</span>
                    <span>{item.percentage}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
              {stats.breakdown.length === 0 && (
                <p className="text-center text-xs font-semibold text-slate-400 dark:text-zinc-500 py-6">
                  No breakdown details available
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
