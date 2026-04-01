// components/dashboard/sidebar.tsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  MessageSquare,
  FileText,
  Settings,
  LogOut,
  Shield,
  ShieldAlert,
} from "lucide-react";

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
  isAdmin?: boolean;
}

const navItems = [
  { href: "/dashboard/chat", label: "AI Chat", icon: MessageSquare },
  { href: "/dashboard/invoices", label: "Invoices", icon: FileText },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user, isAdmin = false }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Hide the main sidebar when inside admin section (admin has its own sidebar)
  if (pathname.startsWith("/dashboard/admin")) {
    return null;
  }

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <aside className="w-64 h-full bg-white border-r border-slate-200 flex flex-col">
      {/* Logo */}
      <div className="p-5 border-b border-slate-200">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="text-sm font-bold text-slate-900 block leading-tight">
              Vici
            </span>
            <span className="text-[10px] text-emerald-600 font-medium uppercase tracking-wider">
              AI-Powered
            </span>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}

        {/* Admin Link — only visible if isAdmin */}
        {isAdmin && (
          <>
            <div className="my-3 border-t border-slate-200" />
            <Link
              href="/dashboard/admin"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/admin")
                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                  : "text-amber-600 hover:text-amber-700 hover:bg-amber-50"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Security Admin
            </Link>
          </>
        )}
      </nav>

      {/* User / Sign Out */}
      <div className="p-3 border-t border-slate-200">
        <div className="px-3 py-2 mb-2">
          <p className="text-sm font-medium text-slate-900 truncate">
            {user.fullName || "User"}
          </p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}