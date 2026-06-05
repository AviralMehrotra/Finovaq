"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAVIGATION_ITEMS } from "@/constants/navigation";
import { cn } from "@/lib/utils";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { toast } from "sonner";
import { startTransition } from "react";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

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
      <nav className="flex-1 px-4 py-6 space-y-1">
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
