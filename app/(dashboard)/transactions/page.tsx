import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import TransactionsTableClient from "./_components/transactions-table-client";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    category?: string;
    search?: string;
  }>;
}

export default async function TransactionsPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Resolve searchParams promise
  const resolvedParams = await searchParams;
  const page = Math.max(1, parseInt(resolvedParams.page || "1"));
  const categoryFilter = resolvedParams.category || "all";
  const searchQuery = resolvedParams.search || "";

  const limit = 10;
  const skip = (page - 1) * limit;

  // Build prisma query
  const whereClause: any = { userId: user.id };

  if (categoryFilter !== "all") {
    whereClause.categoryId = categoryFilter;
  }

  if (searchQuery) {
    whereClause.description = {
      contains: searchQuery,
      mode: "insensitive",
    };
  }

  // Database Queries
  const [expenses, total, categories] = await Promise.all([
    prisma.expense.findMany({
      where: whereClause,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy: { expenseDate: "desc" },
      skip,
      take: limit,
    }),
    prisma.expense.count({ where: whereClause }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Transactions
        </h2>
        <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
          Curating your financial narrative through architectural precision and granular data analysis.
        </p>
      </div>

      {/* Main Interactive Table wrapper */}
      <TransactionsTableClient
        expenses={expenses}
        categories={categories}
        pagination={{
          page,
          limit,
          total,
          totalPages,
        }}
        currency={user.currency || "USD"}
      />
    </div>
  );
}
