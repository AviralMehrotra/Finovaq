"use client";

import { useTheme } from "next-themes";
import { Bell, Sun, Moon, Search, CheckCircle2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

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
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white transition-colors rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-white dark:ring-zinc-950" />
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xl z-50 space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-zinc-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Notifications
                </h4>
                <span className="text-[10px] font-bold text-accent">3 New</span>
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

        {/* User profile details */}
        <div className="flex items-center space-x-3">
          <div className="text-right">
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
          <Avatar className="h-9 w-9 border border-slate-200 dark:border-zinc-800">
            <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
              {getInitials(user?.name)}
            </AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
}
