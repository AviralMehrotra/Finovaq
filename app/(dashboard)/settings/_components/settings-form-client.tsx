"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateUserAction } from "@/app/actions/auth";
import { updateBudgetAction } from "@/app/actions/expense";
import { createCustomCategoryAction, deleteCustomCategoryAction } from "@/app/actions/category";
import { createRazorpayOrderAction, upgradeUserToProAction } from "@/app/actions/subscription";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, User, Wallet, Tag, Plus, Trash2, CreditCard, Sparkles } from "lucide-react";
import { COMMON_CURRENCIES } from "@/lib/currency";

interface SettingsFormClientProps {
  user: {
    name: string;
    email: string;
    currency?: string;
    plan?: string;
  };
  currentBudgetAmount: number;
  categories: Array<{ id: string; name: string; isCustom: boolean }>;
}

export default function SettingsFormClient({
  user,
  currentBudgetAmount,
  categories,
}: SettingsFormClientProps) {
  const router = useRouter();
  const [isPendingProfile, startProfileTransition] = useTransition();
  const [isPendingBudget, startBudgetTransition] = useTransition();
  const [isPendingCategory, startCategoryTransition] = useTransition();
  const [isPendingSub, startSubTransition] = useTransition();

  // Profile fields
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currency, setCurrency] = useState(user.currency || "USD");
  const [password, setPassword] = useState("");

  // Category Architect fields
  const [newCategoryName, setNewCategoryName] = useState("");

  const handleUpgradePro = () => {
    startSubTransition(async () => {
      // 1. Ensure Razorpay SDK script is loaded
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        toast.error("Failed to load Razorpay SDK. Please check your internet connection.");
        return;
      }

      // 2. Create Razorpay order
      const res = await createRazorpayOrderAction();
      if (!res.success || !res.orderId || !res.keyId) {
        toast.error(res.error || "Failed to initialize checkout session");
        return;
      }

      // 3. Open Razorpay Checkout Modal
      const options = {
        key: res.keyId,
        amount: res.amount,
        currency: res.currency,
        name: "Finovaq Fintech",
        description: "Upgrade to Pro Subscription",
        image: "/Finovaq-favicon.png",
        order_id: res.orderId,
        handler: async function (response: any) {
          toast.loading("Verifying payment...", { id: "rzp-pay" });
          const upRes = await upgradeUserToProAction(
            response.razorpay_payment_id,
            response.razorpay_order_id
          );
          if (upRes.success) {
            toast.success("Payment successful! Welcome to PRO Plan.", { id: "rzp-pay" });
            router.refresh();
          } else {
            toast.error(upRes.error || "Failed to activate subscription", { id: "rzp-pay" });
          }
        },
        prefill: {
          name: user.name,
          email: user.email,
        },
        theme: {
          color: "#6366f1",
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.on("payment.failed", function (response: any) {
        toast.error(`Payment failed: ${response.error.description}`);
      });
      razorpayWindow.open();
    });
  };

  // Budget fields
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [targetCategoryId, setTargetCategoryId] = useState<string>("ALL");
  const [budgetAmount, setBudgetAmount] = useState(String(currentBudgetAmount || ""));

  // Handle Profile Update
  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!email.trim()) {
      toast.error("Email is required");
      return;
    }

    startProfileTransition(async () => {
      const res = await updateUserAction({
        name,
        email,
        currency,
        password: password.trim() ? password : undefined,
      });

      if (res.success) {
        toast.success("Profile details updated successfully!");
        setPassword("");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update profile details");
      }
    });
  };

  // Handle Create Category
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      toast.error("Please enter a category name");
      return;
    }

    startCategoryTransition(async () => {
      const res = await createCustomCategoryAction(newCategoryName);
      if (res.success) {
        toast.success(`Category "${newCategoryName.trim()}" created!`);
        setNewCategoryName("");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to create category");
      }
    });
  };

  // Handle Delete Category
  const handleDeleteCategory = (categoryId: string, categoryName: string) => {
    startCategoryTransition(async () => {
      const res = await deleteCustomCategoryAction(categoryId);
      if (res.success) {
        toast.success(`Category "${categoryName}" deleted!`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete category");
      }
    });
  };

  // Handle Budget Update
  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(budgetAmount);
    if (isNaN(amount) || amount < 0) {
      toast.error("Please enter a valid budget amount");
      return;
    }

    startBudgetTransition(async () => {
      const res = await updateBudgetAction(
        amount,
        selectedMonth,
        selectedYear,
        targetCategoryId === "ALL" ? null : targetCategoryId
      );
      if (res.success) {
        toast.success("Budget target updated successfully!");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update budget");
      }
    });
  };

  const monthsList = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Left Column: Profile & Custom Categories */}
      <div className="lg:col-span-8 space-y-6">
        {/* Profile Settings */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
          <CardHeader className="p-0 pb-6 border-b border-slate-100 dark:border-zinc-800/80 mb-6 flex flex-row items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
              <User className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-md font-bold text-slate-900 dark:text-white leading-none">
                Profile Settings
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Customize your user details and access credentials
              </CardDescription>
            </div>
          </CardHeader>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Full Name
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="currency" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Preferred Currency
                </Label>
                <select
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-transparent text-sm text-slate-800 dark:text-zinc-200 focus:outline-none"
                >
                  {COMMON_CURRENCIES.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pass" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  New Password (Leave blank to keep current)
                </Label>
                <Input
                  id="pass"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="pt-4">
              <Button
                type="submit"
                disabled={isPendingProfile}
                className="bg-primary hover:bg-primary/90 text-white font-semibold h-10 rounded-xl px-5 shadow-md shadow-primary/10 transition-all text-xs"
              >
                {isPendingProfile ? (
                  <>
                    <Loader2 className="mr-2 h-4.5 w-4.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Profile Changes"
                )}
              </Button>
            </div>
          </form>
        </Card>

        {/* Custom Category Architect */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
          <CardHeader className="p-0 pb-6 border-b border-slate-100 dark:border-zinc-800/80 mb-6 flex flex-row items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-accent/10 dark:bg-accent/20 flex items-center justify-center">
              <Tag className="h-4.5 w-4.5 text-accent" />
            </div>
            <div>
              <CardTitle className="text-md font-bold text-slate-900 dark:text-white leading-none">
                Custom Categories
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Create user-specific tags for transaction auto-categorization
              </CardDescription>
            </div>
          </CardHeader>

          <form onSubmit={handleCreateCategory} className="flex gap-3 mb-6">
            <Input
              placeholder="Add new category (e.g. Side Hustle, Fitness)..."
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl text-sm flex-1"
            />
            <Button
              type="submit"
              disabled={isPendingCategory}
              className="bg-accent hover:bg-accent/90 text-white font-semibold h-10 rounded-xl px-4 text-xs shrink-0 flex items-center gap-1.5"
            >
              {isPendingCategory ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Add Category</span>
                </>
              )}
            </Button>
          </form>

          {/* Active Categories List */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
              Your Active Categories
            </h4>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    cat.isCustom
                      ? "bg-accent/10 text-accent border-accent/20"
                      : "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200/60 dark:border-zinc-700/60"
                  }`}
                >
                  <span>{cat.name}</span>
                  {cat.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                      className="text-slate-400 hover:text-red-500 transition-colors ml-1"
                      title="Delete category"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Right Column: Budget Architect */}
      <div className="lg:col-span-4 space-y-6">
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
          <CardHeader className="p-0 pb-6 border-b border-slate-100 dark:border-zinc-800/80 mb-6 flex flex-row items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-accent/10 dark:bg-accent/20 flex items-center justify-center">
              <Wallet className="h-4.5 w-4.5 text-accent" />
            </div>
            <div>
              <CardTitle className="text-md font-bold text-slate-900 dark:text-white leading-none">
                Budget Architect
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Configure spending goals per month or per category
              </CardDescription>
            </div>
          </CardHeader>

          <form onSubmit={handleBudgetSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="b-cat" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Target Category / Overall
              </Label>
              <select
                id="b-cat"
                value={targetCategoryId}
                onChange={(e) => setTargetCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-transparent text-xs text-slate-800 dark:text-zinc-200 focus:outline-none"
              >
                <option value="ALL">Overall Monthly Limit</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.isCustom ? "(Custom)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="b-month" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Month
                </Label>
                <select
                  id="b-month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-transparent text-xs text-slate-800 dark:text-zinc-200 focus:outline-none"
                >
                  {monthsList.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="b-year" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Year
                </Label>
                <select
                  id="b-year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-transparent text-xs text-slate-800 dark:text-zinc-200 focus:outline-none"
                >
                  {[2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Label htmlFor="budget" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Budget Target Amount ({user.currency || "USD"})
              </Label>
              <Input
                id="budget"
                type="number"
                placeholder="2000"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl text-sm"
              />
            </div>
            <div className="pt-2">
              <Button
                type="submit"
                disabled={isPendingBudget}
                className="bg-accent hover:bg-accent/90 text-white font-semibold h-10 rounded-xl px-5 shadow-md shadow-accent/10 transition-all text-xs w-full"
              >
                {isPendingBudget ? (
                  <>
                    <Loader2 className="mr-2 h-4.5 w-4.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Budget Target"
                )}
              </Button>
            </div>
          </form>
        </Card>

        {/* Subscription & Billing Card */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
          <CardHeader className="p-0 pb-6 border-b border-slate-100 dark:border-zinc-800/80 mb-6 flex flex-row items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
              <CreditCard className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-md font-bold text-slate-900 dark:text-white leading-none">
                Subscription Plan
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Manage your membership tier and features
              </CardDescription>
            </div>
          </CardHeader>

          <div className="space-y-4">
            <div className="p-4 bg-slate-50 dark:bg-zinc-950/50 border border-slate-200/60 dark:border-zinc-800 rounded-2xl space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">Current Plan:</span>
                <span className={`text-xs font-black uppercase px-2.5 py-1 rounded-lg ${
                  user.plan === "PRO"
                    ? "bg-accent/10 text-accent border border-accent/20"
                    : "bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300"
                }`}>
                  {user.plan === "PRO" ? "PRO PLAN ★" : "FREE TIER"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed font-medium pt-1">
                {user.plan === "PRO"
                  ? "Unlimited statement imports, AI auto-categorization, custom categories, & priority support enabled."
                  : "Free plan includes up to 2 statement imports per month & basic expense tracking."}
              </p>
            </div>

            {user.plan !== "PRO" && (
              <Button
                type="button"
                onClick={handleUpgradePro}
                disabled={isPendingSub}
                className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs shadow-md shadow-primary/10 transition-all flex items-center justify-center gap-1.5"
              >
                {isPendingSub ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Upgrade to PRO — {user.currency === "INR" ? "₹299/mo" : "$5/mo"}</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
