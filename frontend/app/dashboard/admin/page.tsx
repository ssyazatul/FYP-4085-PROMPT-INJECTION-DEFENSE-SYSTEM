"use client";

import { useEffect, useState } from "react";
import { Shield, AlertTriangle, Activity } from "lucide-react";

interface SecurityEvent {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  ip_address: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

interface DashboardData {
  activePromptRules: number;
  eventsLast24h: number;
  criticalLast24h: number;
  recentActivity: SecurityEvent[];
}

const severityColors: Record<string, string> = {
  info: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  warning: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
  critical: "bg-red-500/10 text-red-400 border border-red-500/20",
};

const eventTypeLabels: Record<string, string> = {
  login_failed: "Login Failed",
  login_success: "Login Success",
  rate_limit_hit: "Rate Limit Hit",
  prompt_injection_blocked: "Injection Blocked",
  unauthorized_access: "Unauthorized Access",
  invalid_signature: "Invalid Signature",
  csrf_violation: "CSRF Violation",
  suspicious_input: "Suspicious Input",
  tool_call_rejected: "Tool Call Rejected",
  admin_action: "Admin Action",
};

export default function AdminOverview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch("/api/admin/stats");
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error("Failed to fetch admin stats:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-zinc-800 rounded w-48" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-zinc-800/50 rounded-xl" />
          ))}
        </div>
        <div className="h-64 bg-zinc-800/50 rounded-xl" />
      </div>
    );
  }

  if (!data) {
    return <p className="text-zinc-400">Failed to load dashboard data.</p>;
  }

  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Security Overview</h1>
        <p className="text-sm text-slate-500 mt-1">
          Real-time security status of the AI invoice system.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-3 gap-4">
        {/* Active Prompt Rules */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Active Rules
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Shield className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {data.activePromptRules}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Prompt rules enforced</p>
        </div>

        {/* Security Events (24h) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Events (24h)
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <Activity className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {data.eventsLast24h}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Total security events</p>
        </div>

        {/* Critical Events (24h) */}
        <div className={`bg-white border rounded-xl p-5 ${
          data.criticalLast24h > 0
            ? "border-red-500/30"
            : "border-slate-200"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Critical (24h)
            </span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              data.criticalLast24h > 0
                ? "bg-red-500/10 border border-red-500/20"
                : "bg-red-100 border border-amber-700"
            }`}>
              <AlertTriangle className={`w-4 h-4 ${
                data.criticalLast24h > 0 ? "text-red-400" : "text-zinc-500"
              }`} />
            </div>
          </div>
          <p className={`text-3xl font-bold ${
            data.criticalLast24h > 0 ? "text-red-400" : "text-slate-900"
          }`}>
            {data.criticalLast24h}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {data.criticalLast24h > 0
              ? "Requires attention"
              : "No critical events"}
          </p>
        </div>
      </div>

      {/* Recent Activity Feed */}
      <div className="bg-white border border-slate-200 rounded-xl">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Recent Security Events
          </h3>
        </div>

        {data.recentActivity.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <Activity className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
            <p className="text-sm text-zinc-500">
              No security events recorded yet.
            </p>
            <p className="text-xs text-zinc-600 mt-1">
              Events will appear here when prompt injection attempts or other
              security-relevant actions are detected.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {data.recentActivity.map((event) => (
              <div
                key={event.id}
                className="flex items-start gap-3 px-5 py-3 hover:bg-zinc-800/30 transition-colors"
              >
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-0.5 shrink-0 ${
                    severityColors[event.severity] || "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {event.severity}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">
                    {eventTypeLabels[event.event_type] || event.event_type}
                  </p>
                  {event.details && (
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {(event.details as { matched_rule?: string }).matched_rule
                        ? `Rule: ${(event.details as { matched_rule: string }).matched_rule}`
                        : (event.details as { reason?: string }).reason
                        ? `Reason: ${(event.details as { reason: string }).reason}`
                        : JSON.stringify(event.details)}
                    </p>
                  )}
                </div>
                <time className="text-xs text-slate-600 whitespace-nowrap shrink-0">
                  {new Date(event.created_at).toLocaleString()}
                </time>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}