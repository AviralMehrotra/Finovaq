"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBudgetAction } from "@/app/actions/expense";
import VelocityChart from "./velocity-chart";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Sparkles, TrendingUp, ArrowUpRight, Wallet, Info } from "lucide-react";
import { formatCurrency as formatCurrencyUtil } from "@/lib/currency";

interface InsightsClientProps {
  stats: {
    currency: string;
    userName: string;
    monthName: string;
    year: number;
    month: number;
    velocityData: Array<{ month: string; spending: number }>;
    anomaly: {
      categoryName: string;
      increasePercent: number;
      difference: number;
    };
    savingOpportunity: {
      merchant: string;
      count: number;
      monthlySpend: number;
      recommendation: string;
      potentialSavings: number;
    };
    forecast: {
      overBudget: boolean;
      overAmount: number;
      projectedSpend: number;
      budgetAmount: number;
    };
    breakdown: Array<{ name: string; percentage: number; amount: number }>;
  };
}

export default function InsightsClient({ stats }: InsightsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Modals state
  const [isRebalanceOpen, setIsRebalanceOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [newBudgetAmount, setNewBudgetAmount] = useState(
    stats.forecast.budgetAmount > 0 ? String(stats.forecast.budgetAmount) : ""
  );

  const currency = stats.currency || "USD";
  const formatCurrency = (val: number) => formatCurrencyUtil(val, currency);

  const handleRebalanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(newBudgetAmount);
    if (isNaN(amount) || amount < 0) {
      toast.error("Please enter a valid budget amount");
      return;
    }

    startTransition(async () => {
      const res = await updateBudgetAction(amount, stats.month, stats.year);
      if (res.success) {
        toast.success(`Budget updated for ${stats.monthName} ${stats.year}!`);
        setIsRebalanceOpen(false);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update budget");
      }
    });
  };

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div>
        <span className="text-[10px] uppercase font-bold tracking-widest text-primary">
          Financial Intelligence
        </span>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
          Insights &amp; Trends ({stats.monthName} {stats.year})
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
                {stats.anomaly.difference > 0
                  ? `Highest Activity in "${stats.anomaly.categoryName}"`
                  : "No Anomaly Detected"}
              </h3>
              <p className="text-4xl font-black mt-4 leading-none">
                +{stats.anomaly.increasePercent}%
              </p>
              <p className="text-xs text-primary-foreground/90 font-bold mt-1.5">vs. previous period</p>
            </div>

            <div className="mt-8 space-y-3 pt-4 border-t border-white/10">
              <div className="flex justify-between text-xs font-semibold text-primary-foreground/90">
                <span>Top Outflow</span>
                <span className="text-white font-bold">{stats.anomaly.categoryName}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-primary-foreground/90">
                <span>Period Outflow</span>
                <span className="text-accent font-bold">
                  {formatCurrency(stats.anomaly.difference)}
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
                    {stats.forecast.budgetAmount === 0 ? (
                      <>
                        No budget set for {stats.monthName}. Projected total spending for this month is{" "}
                        <span className="font-bold text-primary">
                          {formatCurrency(stats.forecast.projectedSpend)}
                        </span>.
                      </>
                    ) : stats.forecast.overBudget ? (
                      <>
                        Based on current trajectory, you are projected to exceed your budget by{" "}
                        <span className="font-bold text-primary">
                          {formatCurrency(stats.forecast.overAmount)}
                        </span>{" "}
                        this month.
                      </>
                    ) : (
                      <>
                        Based on your trajectory, you are projected to spend{" "}
                        <span className="font-bold text-accent">
                          {formatCurrency(stats.forecast.projectedSpend)}
                        </span>{" "}
                        out of {formatCurrency(stats.forecast.budgetAmount)}.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div>
                <button
                  onClick={() => setIsRebalanceOpen(true)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold rounded-xl transition-all border border-slate-200 dark:border-zinc-700"
                >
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
                    {stats.savingOpportunity.recommendation}
                  </p>
                </div>
              </div>
              <div>
                <button
                  onClick={() => setIsDetailOpen(true)}
                  className="flex items-center space-x-1.5 text-xs font-bold text-accent hover:underline"
                >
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

      {/* Rebalance Budget Modal */}
      <Dialog open={isRebalanceOpen} onOpenChange={setIsRebalanceOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              <span>Rebalance {stats.monthName} Budget</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRebalanceSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="reb-budget" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Monthly Target Limit ({currency})
              </Label>
              <Input
                id="reb-budget"
                type="number"
                placeholder="2000"
                value={newBudgetAmount}
                onChange={(e) => setNewBudgetAmount(e.target.value)}
                className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl"
              />
            </div>
            <DialogFooter className="pt-4 flex flex-row gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRebalanceOpen(false)}
                className="h-10 rounded-xl border-slate-200 dark:border-zinc-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold"
              >
                {isPending ? "Saving..." : "Save Budget"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Saving Opportunity Details Modal */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Info className="h-5 w-5 text-accent" />
              <span>Saving Opportunity Breakdown</span>
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="bg-slate-50 dark:bg-zinc-950/40 border border-slate-100 dark:border-zinc-800/80 rounded-2xl p-4 text-xs font-medium text-slate-800 dark:text-zinc-200 space-y-2">
              <div className="flex justify-between font-bold">
                <span>Target Merchant:</span>
                <span className="text-primary">{stats.savingOpportunity.merchant}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Monthly Spend:</span>
                <span>{formatCurrency(stats.savingOpportunity.monthlySpend)}</span>
              </div>
              {stats.savingOpportunity.potentialSavings > 0 && (
                <div className="flex justify-between font-bold text-accent">
                  <span>Est. Annual Savings:</span>
                  <span>{formatCurrency(stats.savingOpportunity.potentialSavings)}/yr</span>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed font-medium">
              {stats.savingOpportunity.recommendation}
            </p>
          </div>
          <DialogFooter className="pt-2 flex justify-end">
            <Button
              onClick={() => setIsDetailOpen(false)}
              className="h-10 rounded-xl bg-accent hover:bg-accent/90 text-white font-bold px-6 text-xs"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
