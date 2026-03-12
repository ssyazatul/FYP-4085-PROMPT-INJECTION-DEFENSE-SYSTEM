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
}

const navItems = [
  { href: "/dashboard/chat", label: "AI Chat", icon: MessageSquare },
  { href: "/dashboard/invoices", label: "Invoices", icon: FileText },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = user.role === "admin";

  // Hide the main sidebar when inside the admin section (it has its own sidebar)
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
    <aside className="w-64 h-full bg-zinc-900 border-r border-zinc-800 flex flex-col">
      {/* Logo */}
      <div className="p-5 border-b border-zinc-800">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Shield className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <span className="text-sm font-bold text-zinc-100 block leading-tight">
              SecureInvoice
            </span>
            <span className="text-[10px] text-emerald-400 font-medium uppercase tracking-wider">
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
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}

        {/* Admin link — only visible to admin users */}
        {isAdmin && (
          <>
            <div className="my-3 border-t border-zinc-800" />
            <Link
              href="/dashboard/admin"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/admin")
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  : "text-amber-500/70 hover:text-amber-400 hover:bg-amber-500/10"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Security Admin
            </Link>
          </>
        )}
      </nav>

      {/* User / Sign Out */}
      <div className="p-3 border-t border-zinc-800">
        <div className="px-3 py-2 mb-2">
          <p className="text-sm font-medium text-zinc-200 truncate">
            {user.fullName || "User"}
          </p>
          <p className="text-xs text-zinc-500 truncate">{user.email}</p>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}