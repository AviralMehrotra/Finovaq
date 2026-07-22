import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getInsightsStatsAction } from "@/app/actions/expense";
import InsightsClient from "./_components/insights-client";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const stats = await getInsightsStatsAction();

  return <InsightsClient stats={stats} />;
}
