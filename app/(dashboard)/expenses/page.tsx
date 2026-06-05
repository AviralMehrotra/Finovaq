import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { startOfMonth, endOfMonth } from "date-fns";
import ExpenseFormClient from "./_components/expense-form-client";

export const dynamic = "force-dynamic";

export default async function AddExpensePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Database Queries
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
  });

  const recentExpenses = await prisma.expense.findMany({
    where: { userId: user.id },
    orderBy: { expenseDate: "desc" },
    take: 4,
    include: {
      category: {
        select: { name: true },
      },
    },
  });

  const today = new Date();
  const currentStart = startOfMonth(today);
  const currentEnd = endOfMonth(today);

  const budget = await prisma.budget.findFirst({
    where: {
      userId: user.id,
      month: today.getMonth() + 1,
      year: today.getFullYear(),
    },
  });

  const currentExpenses = await prisma.expense.findMany({
    where: {
      userId: user.id,
      expenseDate: { gte: currentStart, lte: currentEnd },
    },
    select: { amount: true },
  });

  const totalSpending = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
  const budgetAmount = budget?.amount || 0;

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div>
        <span className="text-[10px] uppercase font-bold tracking-widest text-primary">
          Transactions &gt; Add New Entry
        </span>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
          Record Transaction
        </h2>
        <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
          Architect your financial future by logging every detail. Our system will automatically
          categorize and analyze the impact on your monthly budget.
        </p>
      </div>

      {/* Main Interactive Form wrapper */}
      <ExpenseFormClient
        categories={categories}
        recentExpenses={recentExpenses}
        budgetAmount={budgetAmount}
        totalSpending={totalSpending}
        currency={user.currency || "USD"}
      />
    </div>
  );
}
