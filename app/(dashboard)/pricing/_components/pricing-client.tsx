"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, X, Sparkles, ShieldCheck, Zap, ArrowRight, Loader2, HelpCircle } from "lucide-react";
import { createRazorpayOrderAction, upgradeUserToProAction } from "@/app/actions/subscription";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/currency";

interface PricingClientProps {
  user: {
    name: string;
    email: string;
    currency?: string;
    plan?: string;
  } | null;
  importCount: number;
}

export default function PricingClient({ user, importCount }: PricingClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");

  const isPro = user?.plan === "PRO";
  const currency = user?.currency || "USD";
  const isRupee = currency === "INR";

  // Pricing calculations
  const monthlyPrice = isRupee ? 299 : 5;
  const annualPriceMonthly = isRupee ? 239 : 4; // 20% discount

  const handleUpgrade = () => {
    startTransition(async () => {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        toast.error("Failed to load Razorpay SDK. Please check your internet connection.");
        return;
      }

      const res = await createRazorpayOrderAction();
      if (!res.success || !res.orderId || !res.keyId) {
        toast.error(res.error || "Failed to initialize checkout session");
        return;
      }

      const options = {
        key: res.keyId,
        amount: res.amount,
        currency: res.currency,
        name: "Finovaq Fintech",
        description: `Upgrade to Pro (${billingCycle.toUpperCase()})`,
        image: "/Finovaq-favicon.png",
        order_id: res.orderId,
        handler: async function (response: any) {
          toast.loading("Verifying payment...", { id: "rzp-pricing" });
          const upRes = await upgradeUserToProAction(
            response.razorpay_payment_id,
            response.razorpay_order_id   // orderId — verified server-side against Razorpay API
          );
          if (upRes.success) {
            toast.success("Payment successful! Welcome to PRO Plan.", { id: "rzp-pricing" });
            router.refresh();
          } else {
            toast.error(upRes.error || "Failed to activate subscription", { id: "rzp-pricing" });
          }
        },
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        theme: {
          color: "#6366f1",
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.open();
    });
  };

  const featureMatrix = [
    {
      feature: "Bank Statement PDF Import Limit",
      free: "2 PDFs / Month",
      pro: "Unlimited PDFs",
      proHighlight: true,
    },
    {
      feature: "Automated ML Expense Categorization",
      free: "Standard Vector Rules",
      pro: "3-Step ML Engine + TF-IDF",
      proHighlight: true,
    },
    {
      feature: "Custom User Category Architect",
      free: false,
      pro: true,
      proHighlight: true,
    },
    {
      feature: "Category-Level Budget Architect",
      free: false,
      pro: true,
      proHighlight: true,
    },
    {
      feature: "Recurring Subscription Savings Scanner",
      free: "Basic Scan",
      pro: "Advanced Scan & Savings Estimate",
      proHighlight: true,
    },
    {
      feature: "Anomaly Outflow Detection",
      free: false,
      pro: true,
      proHighlight: true,
    },
    {
      feature: "Batch PDF Processing",
      free: "Single Stream",
      pro: "Single HTTP Request Parallel Batch",
      proHighlight: true,
    },
    {
      feature: "Live Webhook & Priority Support",
      free: "Community",
      pro: "24/7 Priority Webhook Sync",
      proHighlight: true,
    },
  ];

  return (
    <div className="space-y-12 max-w-6xl mx-auto py-4">
      {/* Hero Header & Billing Toggle */}
      <div className="text-center space-y-4">
        <span className="text-[10px] font-black uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full">
          Subscription Tiers
        </span>
        <h2 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
          Simple, Transparent Pricing for Your Wealth
        </h2>
        <p className="text-sm font-medium text-slate-500 dark:text-zinc-400 max-w-xl mx-auto leading-relaxed">
          Upgrade to unlock unlimited PDF bank statement imports, dynamic ML auto-categorization, custom categories, and automated savings scanners.
        </p>

        {/* Monthly vs Annual Billing Toggle */}
        <div className="pt-4 flex items-center justify-center space-x-3">
          <button
            onClick={() => setBillingCycle("monthly")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              billingCycle === "monthly"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md"
                : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Monthly Billing
          </button>
          <button
            onClick={() => setBillingCycle("annual")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
              billingCycle === "annual"
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Annual Billing</span>
            <span className="bg-accent text-white text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
        {/* Free Starter Card */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/80 dark:border-zinc-800 rounded-3xl p-8 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Free Starter</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-medium">
                  Ideal for casual expense logging
                </p>
              </div>
              {!isPro && (
                <Badge variant="outline" className="border-slate-300 dark:border-zinc-700 text-slate-600 dark:text-zinc-300">
                  Current Plan
                </Badge>
              )}
            </div>

            <div className="flex items-baseline space-x-1">
              <span className="text-4xl font-black text-slate-900 dark:text-white">
                {isRupee ? "₹0" : "$0"}
              </span>
              <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">/ forever</span>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-zinc-800">
              <p className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider">
                Included Features:
              </p>
              <ul className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-400 font-medium">
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0" />
                  <span><strong>2 Bank Statement PDF Imports</strong> / month</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0" />
                  <span>Manual &amp; Single Expense Logging</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0" />
                  <span>Standard System Expense Categories</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0" />
                  <span>Global Monthly Budget Limits</span>
                </li>
                <li className="flex items-center space-x-2.5 text-slate-400 dark:text-zinc-600 line-through">
                  <X className="h-4 w-4 text-slate-300 dark:text-zinc-700 shrink-0" />
                  <span>Custom Category Architect</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8">
            <Button
              variant="outline"
              disabled={!isPro}
              onClick={() => router.push("/dashboard")}
              className="w-full h-11 rounded-2xl border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 font-bold text-xs"
            >
              {!isPro ? "Your Active Plan" : "Downgrade to Free"}
            </Button>
          </div>
        </Card>

        {/* Pro Tier Card (Featured) */}
        <Card className="bg-gradient-to-b from-primary/5 via-white to-accent/5 dark:from-primary/10 dark:via-zinc-900 dark:to-accent/10 border-2 border-primary rounded-3xl p-8 shadow-xl shadow-primary/10 flex flex-col justify-between relative overflow-hidden">
          {/* Most Popular Badge */}
          <div className="absolute top-0 right-8 transform -translate-y-0">
            <span className="bg-primary text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-b-xl shadow-md">
              ★ Most Popular
            </span>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Pro Tier</span>
                <Sparkles className="h-5 w-5 text-accent" />
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-medium">
                For power users who want automated AI financial clarity
              </p>
            </div>

            <div className="flex items-baseline space-x-1">
              <span className="text-4xl font-black text-slate-900 dark:text-white">
                {isRupee
                  ? `₹${billingCycle === "annual" ? annualPriceMonthly : monthlyPrice}`
                  : `$${billingCycle === "annual" ? annualPriceMonthly : monthlyPrice}`}
              </span>
              <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">
                / month {billingCycle === "annual" && "(billed annually)"}
              </span>
            </div>

            <div className="space-y-3 pt-4 border-t border-primary/10 dark:border-zinc-800">
              <p className="text-xs font-bold text-primary uppercase tracking-wider">
                Everything in Free, plus:
              </p>
              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-zinc-200 font-semibold">
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>UNLIMITED</strong> Bank Statement PDF Imports</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>Dynamic ML Engine</strong> + Fast API TF-IDF Model</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>Custom Category Architect</strong> (Add/Delete Tags)</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>Category-Level Budget Architect</strong></span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>Subscription Savings Scanner</strong> &amp; Anomaly Detection</span>
                </li>
                <li className="flex items-center space-x-2.5">
                  <Check className="h-4 w-4 text-accent shrink-0 font-bold" />
                  <span><strong>Priority Webhook Sync</strong> &amp; Instant Support</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8">
            <Button
              onClick={handleUpgrade}
              disabled={isPending || isPro}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-bold rounded-2xl text-xs shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing Checkout...</span>
                </>
              ) : isPro ? (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Active Pro Subscription</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>Upgrade to PRO — {isRupee ? "₹299/mo" : "$5/mo"}</span>
                </>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {/* Feature Comparison Matrix Table */}
      <Card className="bg-white dark:bg-zinc-900 border-slate-200/80 dark:border-zinc-800 rounded-3xl p-8 shadow-sm space-y-6">
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            Detailed Feature Comparison Matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-medium">
            Compare capabilities across Free Starter and Pro Tier plans
          </p>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-100 dark:border-zinc-800">
                <TableHead className="w-[50%] text-xs font-bold text-slate-900 dark:text-white">
                  Capability / Feature
                </TableHead>
                <TableHead className="text-center text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Free Starter
                </TableHead>
                <TableHead className="text-center text-xs font-bold text-primary">
                  Pro Tier ★
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {featureMatrix.map((row, idx) => (
                <TableRow key={idx} className="border-slate-100 dark:border-zinc-800/60">
                  <TableCell className="font-semibold text-xs text-slate-800 dark:text-zinc-200">
                    {row.feature}
                  </TableCell>
                  <TableCell className="text-center text-xs text-slate-500 dark:text-zinc-400 font-medium">
                    {typeof row.free === "boolean" ? (
                      row.free ? (
                        <Check className="h-4 w-4 text-accent mx-auto" />
                      ) : (
                        <X className="h-4 w-4 text-slate-300 dark:text-zinc-700 mx-auto" />
                      )
                    ) : (
                      row.free
                    )}
                  </TableCell>
                  <TableCell className="text-center text-xs font-bold text-slate-900 dark:text-white bg-primary/5 dark:bg-primary/10 rounded-xl">
                    {typeof row.pro === "boolean" ? (
                      row.pro ? (
                        <Check className="h-4 w-4 text-accent mx-auto font-bold" />
                      ) : (
                        <X className="h-4 w-4 text-slate-300 dark:text-zinc-700 mx-auto" />
                      )
                    ) : (
                      row.pro
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
