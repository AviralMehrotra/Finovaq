"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createExpenseAction } from "@/app/actions/expense";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { CheckCircle2, AlertCircle, Loader2, Sparkles, Receipt } from "lucide-react";
import { formatCurrency, getCurrencySymbol } from "@/lib/currency";

interface Category {
  id: string;
  name: string;
}

interface RecentExpense {
  id: string;
  amount: number;
  description: string | null;
  expenseDate: Date;
  category: {
    name: string;
  };
}

interface ExpenseFormClientProps {
  categories: Category[];
  recentExpenses: RecentExpense[];
  budgetAmount: number;
  totalSpending: number;
  currency?: string;
}

export default function ExpenseFormClient({
  categories,
  recentExpenses,
  budgetAmount,
  totalSpending,
  currency = "USD",
}: ExpenseFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Form State
  const [amountStr, setAmountStr] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().substring(0, 10)
  );
  const [description, setDescription] = useState("");

  // AI & Validation Helpers
  const [isValidCurrency, setIsValidCurrency] = useState(false);
  const [aiCategorySuggestion, setAiCategorySuggestion] = useState("");

  // Validate amount format
  useEffect(() => {
    const val = parseFloat(amountStr);
    setIsValidCurrency(!isNaN(val) && val > 0 && /^\d+(\.\d{0,2})?$/.test(amountStr));
  }, [amountStr]);

  // AI Classification engine based on keywords
  useEffect(() => {
    if (!description.trim()) {
      setAiCategorySuggestion("");
      return;
    }

    const desc = description.toLowerCase();
    let suggestedCat = "";

    if (desc.includes("uber") || desc.includes("taxi") || desc.includes("train") || desc.includes("flight") || desc.includes("lufthansa")) {
      suggestedCat = "Travel";
    } else if (desc.includes("gas") || desc.includes("commute") || desc.includes("metro")) {
      suggestedCat = "Transportation";
    } else if (desc.includes("food") || desc.includes("restaurant") || desc.includes("dinner") || desc.includes("coffee") || desc.includes("lunch") || desc.includes("brasserie") || desc.includes("cafe")) {
      suggestedCat = "Food";
    } else if (desc.includes("grocery") || desc.includes("groceries") || desc.includes("supermarket") || desc.includes("walmart") || desc.includes("target") || desc.includes("costco")) {
      suggestedCat = "Groceries";
    } else if (desc.includes("fuel") || desc.includes("petrol") || desc.includes("gas station") || desc.includes("shell") || desc.includes("chevron")) {
      suggestedCat = "Fuel";
    } else if (desc.includes("electricity") || desc.includes("water") || desc.includes("power") || desc.includes("heating") || desc.includes("internet") || desc.includes("wifi")) {
      suggestedCat = "Utilities";
    } else if (desc.includes("stock") || desc.includes("bond") || desc.includes("crypto") || desc.includes("bitcoin") || desc.includes("invest")) {
      suggestedCat = "Investments";
    } else if (desc.includes("insurance") || desc.includes("premium") || desc.includes("policy")) {
      suggestedCat = "Insurance";
    } else if (desc.includes("transfer") || desc.includes("wire") || desc.includes("send") || desc.includes("remit")) {
      suggestedCat = "Transfers";
    } else if (desc.includes("salary") || desc.includes("dividend") || desc.includes("paycheck") || desc.includes("earn") || desc.includes("income")) {
      suggestedCat = "Income";
    } else if (desc.includes("shop") || desc.includes("amazon") || desc.includes("clothe") || desc.includes("buy")) {
      suggestedCat = "Shopping";
    } else if (desc.includes("bill") || desc.includes("netflix") || desc.includes("spotify") || desc.includes("phone")) {
      suggestedCat = "Bills";
    } else if (desc.includes("movie") || desc.includes("game") || desc.includes("play") || desc.includes("fun")) {
      suggestedCat = "Entertainment";
    } else if (desc.includes("doctor") || desc.includes("pill") || desc.includes("clinic") || desc.includes("medicine")) {
      suggestedCat = "Healthcare";
    } else if (desc.includes("class") || desc.includes("book") || desc.includes("course") || desc.includes("tutor") || desc.includes("workshop")) {
      suggestedCat = "Education";
    } else if (desc.includes("house") || desc.includes("apartment") || desc.includes("rent") || desc.includes("paint")) {
      suggestedCat = "Housing";
    }

    if (suggestedCat) {
      const match = categories.find((c) => c.name.toLowerCase() === suggestedCat.toLowerCase());
      if (match) {
        setAiCategorySuggestion(match.name);
      } else {
        setAiCategorySuggestion("");
      }
    } else {
      setAiCategorySuggestion("");
    }
  }, [description, categories]);

  // Apply AI Suggestion
  const applyAiSuggestion = () => {
    if (aiCategorySuggestion) {
      const match = categories.find((c) => c.name === aiCategorySuggestion);
      if (match) {
        setCategoryId(match.id);
        toast.info(`Applied category: ${match.name}`);
      }
    }
  };

  // Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidCurrency) {
      toast.error("Please enter a valid expense amount");
      return;
    }
    if (!categoryId) {
      toast.error("Please select a category");
      return;
    }

    startTransition(async () => {
      const res = await createExpenseAction({
        amount: parseFloat(amountStr),
        categoryId,
        expenseDate: new Date(expenseDate),
        description,
      });

      if (res.success) {
        toast.success("Expense recorded successfully!");
        setAmountStr("");
        setCategoryId("");
        setDescription("");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to save expense");
      }
    });
  };

  // Dynamic Projection calculations
  const inputAmount = parseFloat(amountStr) || 0;
  const newTotalSpending = totalSpending + inputAmount;
  const capacityUsedPercent = budgetAmount > 0 ? (newTotalSpending / budgetAmount) * 100 : 0;
  const remainingCapacity = Math.max(0, 100 - capacityUsedPercent);

  const selectedCategoryName = categories.find((c) => c.id === categoryId)?.name || "Select Category";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Form Area */}
      <div className="lg:col-span-8 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Amount Field */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 block">
              Transaction Amount
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-0 text-5xl font-black text-slate-300 dark:text-zinc-700 select-none">
                {getCurrencySymbol(currency)}
              </span>
              <Input
                type="text"
                placeholder="0.00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                required
                className="border-none bg-transparent text-5xl font-black text-slate-900 dark:text-white focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-slate-200 dark:placeholder:text-zinc-800 w-full h-16"
                style={{ paddingLeft: `${Math.max(1.2, getCurrencySymbol(currency).length) * 1.5}rem` }}
              />
            </div>
            {isValidCurrency && (
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-accent">
                <CheckCircle2 className="h-4 w-4" />
                <span>Valid currency format detected</span>
              </div>
            )}
            {amountStr && !isValidCurrency && (
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
                <AlertCircle className="h-4 w-4" />
                <span>Invalid currency format (e.g. 120.00)</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Category Dropdown */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 block">
                Expense Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
                className="w-full h-11 px-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 text-sm focus:outline-none focus:border-primary dark:focus:border-primary text-slate-800 dark:text-zinc-200"
              >
                <option value="" disabled>
                  Select Architecture Type
                </option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {aiCategorySuggestion && (
                <button
                  type="button"
                  onClick={applyAiSuggestion}
                  className="flex items-center space-x-1 text-xs font-bold text-accent hover:underline mt-1"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Suggestion: {aiCategorySuggestion}</span>
                </button>
              )}
            </div>

            {/* Date Selector */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 block">
                Transaction Date
              </label>
              <Input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
                className="h-11 border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 rounded-xl focus:outline-none text-slate-800 dark:text-zinc-200"
              />
            </div>
          </div>

          {/* Description Textarea */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 block">
              Contextual Description
            </label>
            <Textarea
              placeholder="What was the primary intent of this expenditure?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[120px] border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 rounded-2xl resize-none p-4 text-sm"
            />
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-semibold rounded-2xl shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Recording Transaction...
              </>
            ) : (
              "Save Expense"
            )}
          </Button>
        </form>
      </div>

      {/* Analytics Panel */}
      <div className="lg:col-span-4 space-y-6 self-start mt-0 pt-0">
        {/* Projection Impact */}
        <Card className="mt-0 bg-primary dark:bg-primary/95 border-none text-white rounded-3xl p-6 shadow-xl shadow-primary/10 space-y-6">
          <div>
            <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center mb-4">
              <Sparkles className="h-4 w-4 text-primary-foreground/80" />
            </div>
            <h3 className="font-bold text-md uppercase tracking-wider text-primary-foreground/90 text-xs">
              Architectural Pulse
            </h3>
            <h2 className="font-black text-xl mt-1">Monthly Projection Impact</h2>
          </div>

          <p className="text-sm text-primary-foreground/90 font-medium leading-relaxed">
            {inputAmount > 0 ? (
              <>
                Adding this <span className="font-bold text-white">{formatCurrency(inputAmount, currency)}</span> will
                place your <span className="font-bold text-white">{selectedCategoryName}</span> spending
                at{" "}
                <span className="font-bold text-white">
                  {budgetAmount > 0
                    ? `${Math.round((newTotalSpending / budgetAmount) * 100)}%`
                    : "100%"}
                </span>{" "}
                of total capital, remaining within your optimized blueprint.
              </>
            ) : (
              "Enter an amount to see the dynamic impact of this transaction on your current month's budget blueprint."
            )}
          </p>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex justify-between text-xs font-semibold text-primary-foreground/90">
              <span>BUDGET CAPACITY</span>
              <span>{Math.round(remainingCapacity)}%</span>
            </div>
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round(remainingCapacity))}%` }}
              />
            </div>
          </div>
        </Card>

        {/* Recent Entries */}
        <Card className="bg-white dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-4">
          <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500">
            Recent Similar Entries
          </h3>
          <div className="space-y-4">
            {recentExpenses.map((exp) => (
              <div key={exp.id} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="h-9 w-9 bg-slate-50 dark:bg-zinc-950 rounded-xl flex items-center justify-center">
                    <Receipt className="h-4.5 w-4.5 text-slate-400 dark:text-zinc-500" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 leading-none">
                      {exp.description || exp.category.name}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 mt-1">
                      {new Date(exp.expenseDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                  -{formatCurrency(exp.amount, currency)}
                </span>
              </div>
            ))}
            {recentExpenses.length === 0 && (
              <p className="text-center text-xs font-semibold text-slate-400 dark:text-zinc-500 py-4">
                No recent entries
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
