import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import SettingsFormClient from "./_components/settings-form-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Fetch current month's budget
  const today = new Date();
  const budget = await prisma.budget.findFirst({
    where: {
      userId: user.id,
      month: today.getMonth() + 1,
      year: today.getFullYear(),
    },
  });

  const budgetAmount = budget?.amount || 0;

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Settings
        </h2>
        <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
          Configure your personal preferences, budget parameters, and security details.
        </p>
      </div>

      {/* Main Form controls wrapper */}
      <SettingsFormClient user={user} currentBudgetAmount={budgetAmount} />
    </div>
  );
}
