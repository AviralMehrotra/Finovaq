"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateUserAction } from "@/app/actions/auth";
import { updateBudgetAction } from "@/app/actions/expense";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, User, Wallet, Shield } from "lucide-react";
import { COMMON_CURRENCIES } from "@/lib/currency";

interface SettingsFormClientProps {
  user: {
    name: string;
    email: string;
    currency?: string;
  };
  currentBudgetAmount: number;
}

export default function SettingsFormClient({ user, currentBudgetAmount }: SettingsFormClientProps) {
  const router = useRouter();
  const [isPendingProfile, startProfileTransition] = useTransition();
  const [isPendingBudget, startBudgetTransition] = useTransition();

  // Profile fields
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currency, setCurrency] = useState(user.currency || "USD");
  const [password, setPassword] = useState("");

  // Budget fields
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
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

  // Handle Budget Update
  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(budgetAmount);
    if (isNaN(amount) || amount < 0) {
      toast.error("Please enter a valid budget amount");
      return;
    }

    startBudgetTransition(async () => {
      const res = await updateBudgetAction(amount, selectedMonth, selectedYear);
      if (res.success) {
        toast.success("Monthly budget updated successfully!");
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
      {/* Profile Form */}
      <div className="lg:col-span-8 space-y-6">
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
                Customize your user details and access details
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
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Budget & Limits Panel */}
      <div className="lg:col-span-4 space-y-6">
        {/* Budget Setting Form */}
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
                Configure spending goals for any target month
              </CardDescription>
            </div>
          </CardHeader>
          <form onSubmit={handleBudgetSubmit} className="space-y-4">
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
                Monthly Budget Amount ({user.currency || "USD"})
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
                  "Update Budget"
                )}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
