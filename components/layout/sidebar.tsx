"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAVIGATION_ITEMS } from "@/constants/navigation";
import { cn } from "@/lib/utils";
import { LogOut, Sparkles, ArrowRight } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { createRazorpayOrderAction, upgradeUserToProAction } from "@/app/actions/subscription";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import { toast } from "sonner";
import { startTransition, useTransition } from "react";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startSubTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      const res = await logoutAction();
      if (res.success) {
        toast.success("Logged out successfully");
        router.push("/login");
        router.refresh();
      }
    });
  };

  const handleQuickUpgrade = () => {
    startSubTransition(async () => {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        toast.error("Failed to load Razorpay SDK.");
        return;
      }

      const res = await createRazorpayOrderAction();
      if (!res.success || !res.orderId || !res.keyId) {
        toast.error(res.error || "Failed to initialize checkout session");
        return;
      }

      const options = {
        key: res.keyId,
        amount: res.amount,
        currency: res.currency,
        name: "Finovaq Fintech",
        description: "Upgrade to Pro Subscription",
        image: "/Finovaq-favicon.png",
        order_id: res.orderId,
        handler: async function (response: any) {
          toast.loading("Verifying payment...", { id: "rzp-side" });
          const upRes = await upgradeUserToProAction(
            response.razorpay_payment_id,
            response.razorpay_order_id
          );
          if (upRes.success) {
            toast.success("Payment successful! Welcome to PRO Plan.", { id: "rzp-side" });
            router.refresh();
          } else {
            toast.error(upRes.error || "Failed to activate subscription", { id: "rzp-side" });
          }
        },
        theme: {
          color: "#6366f1",
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.open();
    });
  };

  return (
    <aside className="w-64 border-r border-slate-200/60 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/20 flex flex-col h-screen sticky top-0">
      {/* Brand Logo */}
      <div className="p-6 border-b border-slate-200/50 dark:border-zinc-800/50">
        <Link href="/dashboard" className="flex items-center space-x-2">
          <img
            src="/Finovaq-favicon.png"
            alt="Finovaq Logo"
            className="h-9 w-9 object-contain"
          />
          <div>
            <h1 className="font-bold text-lg leading-none text-slate-900 dark:text-white tracking-tight">
              Finovaq
            </h1>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-zinc-500 block mt-0.5">
              Premium Fintech
            </span>
          </div>
        </Link>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {NAVIGATION_ITEMS.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 relative group",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100/70 dark:hover:bg-zinc-900/50 hover:text-slate-900 dark:hover:text-white"
              )}
            >
              {/* Left active vertical indicator bar */}
              {isActive && (
                <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-primary" />
              )}
              <Icon
                className={cn(
                  "h-5 w-5 transition-transform duration-200 group-hover:scale-105",
                  isActive ? "text-sidebar-accent-foreground" : "text-slate-400 dark:text-zinc-500"
                )}
              />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Pro Upgrade Widget Banner */}
      <div className="px-4 pb-3">
        <div className="p-4 bg-gradient-to-br from-primary/10 via-primary/5 to-accent/10 dark:from-primary/20 dark:via-zinc-900 dark:to-accent/20 border border-primary/20 dark:border-primary/30 rounded-2xl space-y-2 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md">
              Pro Tier ★
            </span>
            <Sparkles className="h-4 w-4 text-accent animate-pulse" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 leading-snug">
            Unlock Unlimited Imports &amp; AI Intelligence
          </p>
          <div className="pt-1 flex items-center gap-2">
            <button
              onClick={handleQuickUpgrade}
              disabled={isPending}
              className="flex-1 py-1.5 px-3 bg-primary hover:bg-primary/90 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1 group-hover:scale-[1.02]"
            >
              <span>Upgrade</span>
              <ArrowRight className="h-3 w-3" />
            </button>
            <Link
              href="/pricing"
              className="py-1.5 px-2.5 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
            >
              Plans
            </Link>
          </div>
        </div>
      </div>

      {/* Footer / Logout */}
      <div className="p-4 border-t border-slate-200/50 dark:border-zinc-800/50">
        <button
          onClick={handleLogout}
          className="flex w-full items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-600 dark:text-zinc-400 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 dark:hover:text-red-400 transition-all duration-200"
        >
          <LogOut className="h-5 w-5 text-slate-400 dark:text-zinc-500 group-hover:text-red-500" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
