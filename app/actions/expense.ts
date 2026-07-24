"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { z } from "zod";
import { categorizeTransaction } from "@/services/prediction.service";
import {
  startOfMonth,
  endOfMonth,
  subMonths,
  eachDayOfInterval,
  format,
  isSameDay,
  differenceInDays,
  startOfDay,
  endOfDay,
} from "date-fns";

const expenseSchema = z.object({
  amount: z.number().positive("Amount must be greater than 0"),
  categoryId: z.string().min(1, "Category is required"),
  expenseDate: z.string().or(z.date()).transform((val) => new Date(val)),
  description: z.string().optional(),
});

// Helper: Ensure user is logged in and return userId
async function requireAuth() {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.userId;
}

// 1. Create Expense
export async function createExpenseAction(data: {
  amount: number;
  categoryId: string;
  expenseDate: string | Date;
  description?: string;
}) {
  try {
    const userId = await requireAuth();
    const parsed = expenseSchema.parse(data);

    const expense = await prisma.expense.create({
      data: {
        amount: parsed.amount,
        categoryId: parsed.categoryId,
        expenseDate: parsed.expenseDate,
        description: parsed.description || "",
        userId,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/insights");

    return { success: true, expense };
  } catch (error: any) {
    console.error("Create expense error:", error);
    return { success: false, error: error.message || "Failed to create expense" };
  }
}

// 2. Update Expense
export async function updateExpenseAction(
  id: string,
  data: {
    amount: number;
    categoryId: string;
    expenseDate: string | Date;
    description?: string;
  }
) {
  try {
    const userId = await requireAuth();
    const parsed = expenseSchema.parse(data);

    // Verify ownership
    const existing = await prisma.expense.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return { success: false, error: "Expense not found or unauthorized" };
    }

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        amount: parsed.amount,
        categoryId: parsed.categoryId,
        expenseDate: parsed.expenseDate,
        description: parsed.description || "",
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/insights");

    return { success: true, expense: updated };
  } catch (error: any) {
    console.error("Update expense error:", error);
    return { success: false, error: error.message || "Failed to update expense" };
  }
}

// 3. Delete Expense
export async function deleteExpenseAction(id: string) {
  try {
    const userId = await requireAuth();

    // Verify ownership
    const existing = await prisma.expense.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return { success: false, error: "Expense not found or unauthorized" };
    }

    await prisma.expense.delete({
      where: { id },
    });

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/insights");

    return { success: true };
  } catch (error: any) {
    console.error("Delete expense error:", error);
    return { success: false, error: error.message || "Failed to delete expense" };
  }
}

// 4. Get Expenses (With Filters & Pagination)
export async function getExpensesAction(filters: {
  page?: number;
  limit?: number;
  categoryId?: string;
  search?: string;
  daysInterval?: number; // e.g. 30 for last 30 days
}) {
  try {
    const userId = await requireAuth();
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const skip = (page - 1) * limit;

    const whereClause: any = { userId };

    if (filters.categoryId && filters.categoryId !== "all") {
      whereClause.categoryId = filters.categoryId;
    }

    if (filters.search) {
      whereClause.description = {
        contains: filters.search,
        mode: "insensitive",
      };
    }

    if (filters.daysInterval) {
      const startDate = subMonths(new Date(), filters.daysInterval / 30); // simplistic mapper
      whereClause.expenseDate = {
        gte: startDate,
      };
    }

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where: whereClause,
        include: { category: true },
        orderBy: { expenseDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.expense.count({ where: whereClause }),
    ]);

    return {
      success: true,
      expenses,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error: any) {
    console.error("Get expenses error:", error);
    return { success: false, error: error.message || "Failed to retrieve expenses", expenses: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } };
  }
}

// 5. Get Dashboard Stats
export async function getDashboardStatsAction(targetDateStr?: string) {
  try {
    const userId = await requireAuth();

    let referenceDate = new Date();
    if (targetDateStr) {
      referenceDate = new Date(targetDateStr);
    } else {
      const mostRecentExpense = await prisma.expense.findFirst({
        where: { userId },
        orderBy: { expenseDate: "desc" },
        select: { expenseDate: true },
      });
      if (mostRecentExpense) {
        referenceDate = new Date(mostRecentExpense.expenseDate);
      }
    }

    const currentStart = startOfMonth(referenceDate);
    const currentEnd = endOfMonth(referenceDate);

    const prevStart = startOfMonth(subMonths(referenceDate, 1));
    const prevEnd = endOfMonth(subMonths(referenceDate, 1));

    // Fetch current user details
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, currency: true },
    });

    // Fetch current month's overall budget & category budgets
    const [budget, categoryBudgets, currentExpenses, prevExpenses, allCategories] = await Promise.all([
      prisma.budget.findFirst({
        where: {
          userId,
          month: referenceDate.getMonth() + 1,
          year: referenceDate.getFullYear(),
          categoryId: null,
        },
      }),
      prisma.budget.findMany({
        where: {
          userId,
          month: referenceDate.getMonth() + 1,
          year: referenceDate.getFullYear(),
          categoryId: { not: null },
        },
        include: { category: true },
      }),
      prisma.expense.findMany({
        where: {
          userId,
          expenseDate: { gte: currentStart, lte: currentEnd },
        },
        include: { category: true },
      }),
      prisma.expense.findMany({
        where: {
          userId,
          expenseDate: { gte: prevStart, lte: prevEnd },
        },
        include: { category: true },
      }),
      prisma.category.findMany({
        where: {
          OR: [{ userId: null }, { userId }],
        },
      }),
    ]);

    // Calculations
    const totalSpending = currentExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const prevTotalSpending = prevExpenses.reduce((sum, exp) => sum + exp.amount, 0);

    // Percentage change vs last month
    let spendingChangePercent = 0;
    if (prevTotalSpending > 0) {
      spendingChangePercent = ((totalSpending - prevTotalSpending) / prevTotalSpending) * 100;
    }

    // Budget Remaining & Utilization
    const budgetAmount = budget?.amount || 0;
    const budgetRemaining = Math.max(0, budgetAmount - totalSpending);
    const budgetUsedPercent = budgetAmount > 0 ? (totalSpending / budgetAmount) * 100 : 0;

    // Highest Category
    const categoryTotals: Record<string, { name: string; amount: number }> = {};
    currentExpenses.forEach((exp) => {
      if (!categoryTotals[exp.categoryId]) {
        categoryTotals[exp.categoryId] = { name: exp.category.name, amount: 0 };
      }
      categoryTotals[exp.categoryId].amount += exp.amount;
    });

    let highestCategory = { name: "N/A", amount: 0 };
    Object.values(categoryTotals).forEach((cat) => {
      if (cat.amount > highestCategory.amount) {
        highestCategory = cat;
      }
    });

    // Avg Daily Spend (Current month)
    const today = new Date();
    let daysElapsed = referenceDate.getDate();
    if (referenceDate.getMonth() !== today.getMonth() || referenceDate.getFullYear() !== today.getFullYear()) {
      daysElapsed = currentEnd.getDate(); // Use total days of month if it's a past month
    }
    const avgDailySpend = totalSpending / (daysElapsed || 1);

    const prevDaysElapsed = prevEnd.getDate();
    const prevAvgDailySpend = prevTotalSpending / prevDaysElapsed;
    let avgDailyChangePercent = 0;
    if (prevAvgDailySpend > 0) {
      avgDailyChangePercent = ((avgDailySpend - prevAvgDailySpend) / prevAvgDailySpend) * 100;
    }

    // Spending Architecture Chart Data (Group by calendar day)
    const currentInterval = eachDayOfInterval({ start: currentStart, end: currentEnd });
    const prevInterval = eachDayOfInterval({ start: prevStart, end: prevEnd });

    const chartData = currentInterval.map((date, idx) => {
      const dayNum = date.getDate();
      const currentDayExpenses = currentExpenses.filter((e) => e.expenseDate.getDate() === dayNum);
      const prevDayExpenses = prevExpenses.filter((e) => e.expenseDate.getDate() === dayNum);

      return {
        dayLabel: format(date, "MMM dd"),
        dayIndex: dayNum,
        current: currentDayExpenses.reduce((sum, e) => sum + e.amount, 0),
        previous: prevDayExpenses.reduce((sum, e) => sum + e.amount, 0),
      };
    });

    // Distribution (Donut Chart)
    const distribution = Object.values(categoryTotals)
      .map((cat) => ({
        name: cat.name,
        value: cat.amount,
      }))
      .sort((a, b) => b.value - a.value);

    // Category Breakdown with Category-Level Budgets
    const categoryBudgetMap: Record<string, number> = {};
    categoryBudgets.forEach((b) => {
      if (b.categoryId) {
        categoryBudgetMap[b.categoryId] = b.amount;
      }
    });

    const categoryBreakdownWithBudgets = Object.entries(categoryTotals).map(([catId, cat]) => ({
      name: cat.name,
      amount: cat.amount,
      budgetLimit: categoryBudgetMap[catId] || 0,
      isExceeded: Boolean(categoryBudgetMap[catId] && cat.amount > categoryBudgetMap[catId]),
    }));

    return {
      success: true,
      userName: user?.name || "User",
      monthName: format(referenceDate, "MMMM"),
      prevMonthName: format(subMonths(referenceDate, 1), "MMMM"),
      currency: user?.currency || "USD",
      totalSpending,
      spendingChangePercent,
      budgetAmount,
      budgetRemaining,
      budgetUsedPercent,
      highestCategory,
      avgDailySpend,
      avgDailyChangePercent,
      chartData,
      distribution,
      allCategories,
      categoryBreakdownWithBudgets,
    };
  } catch (error: any) {
    console.error("Dashboard stats error:", error);
    return {
      success: false,
      error: error.message || "Failed to load dashboard statistics",
      userName: "User",
      monthName: "October",
      prevMonthName: "September",
      currency: "USD",
      totalSpending: 0,
      spendingChangePercent: 0,
      budgetAmount: 0,
      budgetRemaining: 0,
      budgetUsedPercent: 0,
      highestCategory: { name: "N/A", amount: 0 },
      avgDailySpend: 0,
      avgDailyChangePercent: 0,
      chartData: [],
      distribution: [],
      allCategories: [],
    };
  }
}

// 6. Get Insights Stats
export async function getInsightsStatsAction(targetDateStr?: string) {
  try {
    const userId = await requireAuth();

    let today = new Date();
    if (targetDateStr) {
      today = new Date(targetDateStr);
    } else {
      const mostRecentExpense = await prisma.expense.findFirst({
        where: { userId },
        orderBy: { expenseDate: "desc" },
        select: { expenseDate: true },
      });
      if (mostRecentExpense) {
        today = new Date(mostRecentExpense.expenseDate);
      }
    }

    // 1. Spending Velocity: aggregate last 6 months in a single query, then group in JS
    const sixMonthsAgo = startOfMonth(subMonths(today, 5));
    const sixMonthsAgoEnd = endOfMonth(today);

    const allVelocityExpenses = await prisma.expense.findMany({
      where: {
        userId,
        expenseDate: { gte: sixMonthsAgo, lte: sixMonthsAgoEnd },
      },
      select: { amount: true, expenseDate: true },
    });

    const velocityData = Array.from({ length: 6 }, (_, i) => {
      const date = subMonths(today, 5 - i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);
      const total = allVelocityExpenses
        .filter((e) => e.expenseDate >= start && e.expenseDate <= end)
        .reduce((sum, e) => sum + e.amount, 0);
      return { month: format(date, "MMM"), spending: total };
    });

    // 2. Anomaly Detection & Insights Data
    const currentStart = startOfMonth(today);
    const currentEnd = endOfMonth(today);
    const prevStart = startOfMonth(subMonths(today, 1));
    const prevEnd = endOfMonth(subMonths(today, 1));

    const [currentExpenses, prevExpenses, currentBudget, user] = await Promise.all([
      prisma.expense.findMany({
        where: { userId, expenseDate: { gte: currentStart, lte: currentEnd } },
        include: { category: true },
      }),
      prisma.expense.findMany({
        where: { userId, expenseDate: { gte: prevStart, lte: prevEnd } },
        include: { category: true },
      }),
      prisma.budget.findFirst({
        where: {
          userId,
          month: today.getMonth() + 1,
          year: today.getFullYear(),
        },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { currency: true, name: true },
      }),
    ]);

    // Grouping
    const currentCatMap: Record<string, { name: string; total: number }> = {};
    currentExpenses.forEach((exp) => {
      if (!currentCatMap[exp.categoryId]) {
        currentCatMap[exp.categoryId] = { name: exp.category.name, total: 0 };
      }
      currentCatMap[exp.categoryId].total += exp.amount;
    });

    const prevCatMap: Record<string, number> = {};
    prevExpenses.forEach((exp) => {
      prevCatMap[exp.categoryId] = (prevCatMap[exp.categoryId] || 0) + exp.amount;
    });

    // Detect anomalies (any category with growth > 20% and spends > $10)
    let anomalies = [];
    for (const [catId, currentData] of Object.entries(currentCatMap)) {
      const prevTotal = prevCatMap[catId] || 0;
      if (prevTotal > 0) {
        const increasePercent = ((currentData.total - prevTotal) / prevTotal) * 100;
        if (increasePercent >= 20 && currentData.total > 10) {
          anomalies.push({
            categoryName: currentData.name,
            increasePercent: Math.round(increasePercent),
            currentSpend: currentData.total,
            prevSpend: prevTotal,
            difference: currentData.total - prevTotal,
          });
        }
      }
    }

    // Dynamic Primary Anomaly
    let primaryAnomaly;
    if (anomalies.length > 0) {
      anomalies.sort((a, b) => b.difference - a.difference);
      primaryAnomaly = anomalies[0];
    } else {
      // Find highest spend category in current month if no surge anomaly
      const topCat = Object.values(currentCatMap).sort((a, b) => b.total - a.total)[0];
      if (topCat) {
        const prevTotal = Object.values(prevCatMap).reduce((a, b) => a + b, 0);
        primaryAnomaly = {
          categoryName: topCat.name,
          increasePercent: prevTotal > 0 ? Math.round((topCat.total / prevTotal) * 100) : 100,
          currentSpend: topCat.total,
          prevSpend: 0,
          difference: topCat.total,
        };
      } else {
        primaryAnomaly = {
          categoryName: "General",
          increasePercent: 0,
          currentSpend: 0,
          prevSpend: 0,
          difference: 0,
        };
      }
    }

    // 3. Dynamic Saving Opportunity Scanner
    // Find merchant/descriptions appearing multiple times or high value subscriptions
    const descriptionCounts: Record<string, { count: number; total: number }> = {};
    currentExpenses.forEach((exp) => {
      const name = exp.description || exp.category.name;
      if (!descriptionCounts[name]) {
        descriptionCounts[name] = { count: 0, total: 0 };
      }
      descriptionCounts[name].count += 1;
      descriptionCounts[name].total += exp.amount;
    });

    let topRecurringMerchant = "";
    let topRecurringCount = 0;
    let topRecurringTotal = 0;

    for (const [name, stats] of Object.entries(descriptionCounts)) {
      if (stats.count > 1 && stats.count > topRecurringCount) {
        topRecurringMerchant = name;
        topRecurringCount = stats.count;
        topRecurringTotal = stats.total;
      }
    }

    let savingOpportunity;
    if (topRecurringMerchant) {
      const estAnnualSaving = Math.round(topRecurringTotal * 0.15 * 12);
      savingOpportunity = {
        merchant: topRecurringMerchant,
        count: topRecurringCount,
        monthlySpend: topRecurringTotal,
        recommendation: `Multiple transactions (${topRecurringCount}x) detected for "${topRecurringMerchant}". Bundling or switching to an annual plan could save up to ${estAnnualSaving} per year.`,
        potentialSavings: estAnnualSaving,
      };
    } else if (currentExpenses.length > 0) {
      const highestExp = [...currentExpenses].sort((a, b) => b.amount - a.amount)[0];
      const name = highestExp.description || highestExp.category.name;
      const estAnnualSaving = Math.round(highestExp.amount * 0.1);
      savingOpportunity = {
        merchant: name,
        count: 1,
        monthlySpend: highestExp.amount,
        recommendation: `High single expenditure found: "${name}". Setting up spending limits could optimize your capital reserve by ${estAnnualSaving}.`,
        potentialSavings: estAnnualSaving,
      };
    } else {
      savingOpportunity = {
        merchant: "Subscriptions",
        count: 0,
        monthlySpend: 0,
        recommendation: "Log your daily transactions to automatically discover personalized savings opportunities and annual discount bundling.",
        potentialSavings: 0,
      };
    }

    // 4. Predictive Forecast
    const daysElapsed = today.getDate();
    const daysInMonth = endOfMonth(today).getDate();
    const currentTotal = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
    const projectedSpend = (currentTotal / (daysElapsed || 1)) * daysInMonth;

    const budgetAmount = currentBudget?.amount || 0;
    const overBudget = budgetAmount > 0 && projectedSpend > budgetAmount;
    const overAmount = overBudget ? Math.round(projectedSpend - budgetAmount) : 0;

    // 5. Category Breakdown progress bars
    const totalCurrentSpending = currentTotal || 1;
    const breakdown = Object.values(currentCatMap)
      .map((cat) => ({
        name: cat.name,
        percentage: Math.round((cat.total / totalCurrentSpending) * 100),
        amount: cat.total,
      }))
      .sort((a, b) => b.percentage - a.percentage);

    return {
      success: true,
      currency: user?.currency || "USD",
      userName: user?.name || "User",
      monthName: format(today, "MMMM"),
      year: today.getFullYear(),
      month: today.getMonth() + 1,
      velocityData,
      anomaly: {
        categoryName: primaryAnomaly.categoryName,
        increasePercent: primaryAnomaly.increasePercent,
        difference: primaryAnomaly.difference,
      },
      savingOpportunity,
      forecast: {
        overBudget,
        overAmount,
        projectedSpend: Math.round(projectedSpend),
        budgetAmount,
      },
      breakdown,
    };
  } catch (error: any) {
    console.error("Insights stats error:", error);
    return {
      success: false,
      error: error.message || "Failed to load insights",
      currency: "USD",
      userName: "User",
      monthName: "June",
      year: 2026,
      month: 6,
      velocityData: [],
      anomaly: { categoryName: "General", increasePercent: 0, difference: 0 },
      savingOpportunity: {
        merchant: "Subscriptions",
        count: 0,
        monthlySpend: 0,
        recommendation: "Log your daily transactions to automatically discover personalized savings opportunities.",
        potentialSavings: 0,
      },
      forecast: { overBudget: false, overAmount: 0, projectedSpend: 0, budgetAmount: 0 },
      breakdown: [],
    };
  }
}

// 7. Update Budget (Total or Category-Specific)
export async function updateBudgetAction(
  amount: number,
  targetMonth?: number,
  targetYear?: number,
  categoryId?: string | null
) {
  try {
    const userId = await requireAuth();
    const today = new Date();
    const month = targetMonth || (today.getMonth() + 1);
    const year = targetYear || today.getFullYear();
    const targetCategoryId = categoryId && categoryId.trim() !== "ALL" ? categoryId : null;

    // Check if budget exists for this month/year/categoryId
    const existing = await prisma.budget.findFirst({
      where: {
        userId,
        month,
        year,
        categoryId: targetCategoryId,
      },
    });

    let budget;
    if (existing) {
      budget = await prisma.budget.update({
        where: { id: existing.id },
        data: { amount },
      });
    } else {
      budget = await prisma.budget.create({
        data: {
          amount,
          month,
          year,
          userId,
          categoryId: targetCategoryId,
        },
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/insights");
    revalidatePath("/settings");

    return { success: true, budget };
  } catch (error: any) {
    console.error("Update budget error:", error);
    return { success: false, error: error.message || "Failed to update budget" };
  }
}

// 8. Get Category-Level Budgets
export async function getCategoryBudgetsAction(targetMonth?: number, targetYear?: number) {
  try {
    const userId = await requireAuth();
    const today = new Date();
    const month = targetMonth || (today.getMonth() + 1);
    const year = targetYear || today.getFullYear();

    const budgets = await prisma.budget.findMany({
      where: {
        userId,
        month,
        year,
      },
      include: {
        category: true,
      },
    });

    return {
      success: true,
      budgets: budgets.map((b) => ({
        id: b.id,
        amount: b.amount,
        month: b.month,
        year: b.year,
        categoryId: b.categoryId,
        categoryName: b.category ? b.category.name : "Overall Monthly",
      })),
    };
  } catch (error: any) {
    console.error("Get category budgets error:", error);
    return { success: false, error: error.message || "Failed to load budgets", budgets: [] };
  }
}

// Helper: Get user's active categories (system defaults + user custom categories)
export async function getCategoriesAction() {
  try {
    const session = await getSession();
    const userId = session?.userId;

    const categories = await prisma.category.findMany({
      where: userId ? { OR: [{ userId: null }, { userId }] } : { userId: null },
      orderBy: { name: "asc" },
    });
    return { success: true, categories };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to load categories", categories: [] };
  }
}

// 8. Bulk Create Expenses (For statement import)
const MAX_BULK_IMPORT = 500;
const bulkExpensesSchema = z
  .array(expenseSchema)
  .min(1, "At least one expense is required.")
  .max(MAX_BULK_IMPORT, `Cannot import more than ${MAX_BULK_IMPORT} transactions at once.`);

export async function createExpensesBulkAction(data: Array<{
  amount: number;
  categoryId: string;
  expenseDate: string | Date;
  description?: string;
}>) {
  try {
    const userId = await requireAuth();
    const parsed = bulkExpensesSchema.parse(data);

    // Using database transaction to guarantee atomic execution
    const expenses = await prisma.$transaction(
      parsed.map((item) =>
        prisma.expense.create({
          data: {
            amount: item.amount,
            categoryId: item.categoryId,
            expenseDate: item.expenseDate,
            description: item.description || "",
            userId,
          },
        })
      )
    );

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/insights");

    return { success: true, count: expenses.length };
  } catch (error: any) {
    console.error("Bulk create expenses error:", error);
    return { success: false, error: error.message || "Failed to import transactions" };
  }
}

// 9. Predict Expense Category Server Action (Proxy to Python ML backend)
export async function predictCategoryAction(description: string) {
  try {
    const result = await categorizeTransaction(description);
    return { success: true, result };
  } catch (error: any) {
    console.error("Prediction action error:", error);
    return {
      success: false,
      error: error.message || "Failed to predict category",
      result: { category: "Other", confidence: 0.0, isFallback: true },
    };
  }
}


