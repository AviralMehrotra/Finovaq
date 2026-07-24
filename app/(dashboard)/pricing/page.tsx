import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserSubscriptionStatusAction } from "@/app/actions/subscription";
import PricingClient from "./_components/pricing-client";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const subRes = await getUserSubscriptionStatusAction();
  const importCount = subRes.success && subRes.status ? subRes.status.monthlyImportCount : 0;

  return <PricingClient user={user} importCount={importCount} />;
}
