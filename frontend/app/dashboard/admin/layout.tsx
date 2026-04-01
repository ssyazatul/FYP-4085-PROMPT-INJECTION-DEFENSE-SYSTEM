// app/dashboard/admin/layout.tsx
"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  FileText,
  Settings,
  Activity,
  AlertTriangle,
  LayoutDashboard,
  ArrowLeft,
  Lock,
} from "lucide-react";

const adminNavItems = [
  { href: "/dashboard/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/admin/prompt-rules", label: "Prompt Rules", icon: FileText },
  { href: "/dashboard/admin/security-settings", label: "Security Settings", icon: Settings },
  { href: "/dashboard/admin/audit-logs", label: "Audit Logs", icon: Activity },
  { href: "/dashboard/admin/security-events", label: "Security Events", icon: AlertTriangle },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    async function checkAdmin() {
      try {
        const res = await fetch("/api/admin/stats");
        if (res.status === 403 || res.status === 401) {
          setAuthorized(false);
          return;
        }
        setAuthorized(true);
      } catch {
        setAuthorized(false);
      }
    }
    checkAdmin();
  }, []);

  if (authorized === null) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <div className="flex items-center gap-3 text-slate-500">
          <div className="w-5 h-5 border-2 border-slate-300 border-t-emerald-600 rounded-full animate-spin" />
          Verifying admin access...
        </div>
      </div>
    );
  }

  if (authorized === false) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-50 border border-red-200">
            <Lock className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Access Denied</h2>
          <p className="text-slate-500 text-sm">
            You don&apos;t have admin privileges to access this section.
          </p>
          <button
            onClick={() => router.push("/dashboard")}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Admin Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-4 border-b border-slate-200">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
              <Shield className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <span className="text-sm font-bold text-slate-900 block leading-tight">
                Security Admin
              </span>
              <span className="text-[10px] text-amber-600 font-medium uppercase tracking-wider">
                Vici Admin Panel
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {adminNavItems.map((item) => {
            const isActive =
              item.href === "/dashboard/admin"
                ? pathname === "/dashboard/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-xs text-amber-700 font-medium">Security Notice</p>
            <p className="text-xs text-slate-500 mt-1">
              All admin actions are logged to the audit trail.
            </p>
          </div>
        </div>
      </aside>

      {/* Admin Content Area */}
      <main className="flex-1 p-6 overflow-auto bg-slate-50">{children}</main>
    </div>
  );
}