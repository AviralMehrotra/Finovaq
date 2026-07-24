import { LayoutDashboard, PlusCircle, Receipt, TrendingUp, Sparkles, Settings } from "lucide-react";

export const NAVIGATION_ITEMS = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Add Expense",
    href: "/expenses",
    icon: PlusCircle,
  },
  {
    name: "Transactions",
    href: "/transactions",
    icon: Receipt,
  },
  {
    name: "Insights",
    href: "/insights",
    icon: TrendingUp,
  },
  {
    name: "Pricing & Plans",
    href: "/pricing",
    icon: Sparkles,
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
  },
];
export type NavigationItem = (typeof NAVIGATION_ITEMS)[number];
