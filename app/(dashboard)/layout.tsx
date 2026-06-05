import { getCurrentUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { redirect } from "next/navigation";
import { ThemeProvider } from "next-themes";

export default async function DashboardRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  // Route protection fallback if middleware is bypassed
  if (!user) {
    redirect("/login");
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <DashboardLayout user={user}>{children}</DashboardLayout>
    </ThemeProvider>
  );
}
