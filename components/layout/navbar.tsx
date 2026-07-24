"use client";

import { useTheme } from "next-themes";
import { Bell, Sun, Moon, Search, CheckCircle2, Sparkles, Settings, User, LogOut, ChevronDown, ShieldAlert } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { createRazorpayOrderAction, upgradeUserToProAction } from "@/app/actions/subscription";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import { toast } from "sonner";

interface NavbarProps {
  user: {
    name: string;
    email: string;
    plan?: string;
  } | null;
}

export default function Navbar({ user }: NavbarProps) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Avoid hydration mismatch by waiting for mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const getInitials = (name?: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/transactions?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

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
    startTransition(async () => {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        toast.error("Failed to load Razorpay SDK. Please check your internet connection.");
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
          toast.loading("Verifying payment...", { id: "rzp-pay-nav" });
          const upRes = await upgradeUserToProAction(
            response.razorpay_payment_id,
            response.razorpay_order_id
          );
          if (upRes.success) {
            toast.success("Payment successful! Welcome to PRO Plan.", { id: "rzp-pay-nav" });
            setShowUserMenu(false);
            router.refresh();
          } else {
            toast.error(upRes.error || "Failed to activate subscription", { id: "rzp-pay-nav" });
          }
        },
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        theme: {
          color: "#6366f1",
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.open();
    });
  };

  const displayName = user?.name || "User";
  const isPro = user?.plan === "PRO";

  return (
    <header className="h-16 border-b border-slate-200/60 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/20 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between px-8">
      {/* Search Input */}
      <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search transactions or merchants..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-primary dark:focus:border-primary transition-colors"
          />
        </div>
      </form>

      {/* Right Controls */}
      <div className="flex items-center space-x-6">
        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowUserMenu(false);
            }}
            className="relative p-2 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white transition-colors rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-white dark:ring-zinc-950" />
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xl z-50 space-y-3 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-zinc-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Notifications
                </h4>
                <span className="text-[10px] font-bold text-accent">2 New</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex space-x-2.5 items-start">
                  <CheckCircle2 className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-zinc-200">ML Model Synchronized</p>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">FastAPI categorization service running at 100% confidence.</p>
                  </div>
                </div>
                <div className="flex space-x-2.5 items-start">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-zinc-200">HDFC Parser Active</p>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">Vector PDF coordinate matching enabled.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        {mounted && (
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white transition-colors rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900"
            aria-label="Toggle Theme"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        )}

        {/* Vertical divider */}
        <div className="h-6 w-px bg-slate-200 dark:bg-zinc-800" />

        {/* User profile dropdown container */}
        <div className="relative">
          <button
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
            }}
            className="flex items-center space-x-3 p-1.5 rounded-2xl hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all cursor-pointer group"
          >
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-none">
                {displayName}
              </p>
              <p className="text-[10px] font-extrabold tracking-wider mt-0.5">
                {isPro ? (
                  <span className="text-accent">PRO PLAN ★</span>
                ) : (
                  <span className="text-slate-400 dark:text-zinc-500 uppercase">FREE TIER</span>
                )}
              </p>
            </div>
            <Avatar className="h-9 w-9 border border-slate-200 dark:border-zinc-800 ring-2 ring-transparent group-hover:ring-primary/20 transition-all">
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                {getInitials(user?.name)}
              </AvatarFallback>
            </Avatar>
            <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-zinc-200 transition-transform duration-200" />
          </button>

          {/* Interactive User Dropdown Menu */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-3 shadow-xl z-50 space-y-2 animate-in fade-in zoom-in-95 duration-150">
              {/* User Header */}
              <div className="p-3 bg-slate-50 dark:bg-zinc-950/60 rounded-2xl border border-slate-100 dark:border-zinc-800/80">
                <p className="text-sm font-black text-slate-900 dark:text-white leading-none">
                  {displayName}
                </p>
                <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 truncate">
                  {user?.email || "user@example.com"}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                    isPro
                      ? "bg-accent/15 text-accent border border-accent/20"
                      : "bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                  }`}>
                    {isPro ? "PRO PLAN ★" : "FREE TIER (2 IMPORTS/MO)"}
                  </span>
                </div>
              </div>

              {/* Menu Links */}
              <div className="space-y-1 pt-1">
                <Link
                  href="/pricing"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors group"
                >
                  <Sparkles className="h-4 w-4 text-accent group-hover:scale-110 transition-transform" />
                  <span>Pricing &amp; Feature Comparison</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors group"
                >
                  <Settings className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors" />
                  <span>Account &amp; Category Settings</span>
                </Link>

                {!isPro && (
                  <button
                    onClick={handleQuickUpgrade}
                    disabled={isPending}
                    className="flex w-full items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 transition-colors mt-1"
                  >
                    <span className="flex items-center space-x-2">
                      <Sparkles className="h-4 w-4" />
                      <span>Instant Upgrade to Pro</span>
                    </span>
                    <span className="text-[10px] bg-primary text-white px-2 py-0.5 rounded-md font-extrabold">
                      ₹299
                    </span>
                  </button>
                )}
              </div>

              <div className="h-px bg-slate-100 dark:bg-zinc-800 my-1" />

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="flex w-full items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                <LogOut className="h-4 w-4 text-red-500" />
                <span>Log Out Account</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
