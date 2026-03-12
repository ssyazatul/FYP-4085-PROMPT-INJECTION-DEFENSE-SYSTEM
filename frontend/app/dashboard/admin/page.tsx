'use client';

import { useEffect, useState } from 'react';
import {
  Users,
  FileText,
  Shield,
  AlertTriangle,
  Activity,
  MessageSquare,
} from 'lucide-react';

interface Stats {
  totalUsers: number;
  totalInvoices: number;
  activePromptRules: number;
  eventsLast24h: number;
  criticalEventsLast24h: number;
  chatSessionsToday: number;
}

interface SecurityEvent {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

interface DashboardData {
  stats: Stats;
  recentActivity: SecurityEvent[];
  eventBreakdown: Record<string, number>;
  severityBreakdown: Record<string, number>;
}

const severityColors: Record<string, string> = {
  info: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
  critical: 'bg-red-500/10 text-red-400 border border-red-500/20',
};

const eventTypeLabels: Record<string, string> = {
  login_failed: 'Login Failed',
  login_success: 'Login Success',
  rate_limit_hit: 'Rate Limit Hit',
  prompt_injection_blocked: 'Injection Blocked',
  unauthorized_access: 'Unauthorized Access',
  invalid_signature: 'Invalid Signature',
  csrf_violation: 'CSRF Violation',
  suspicious_input: 'Suspicious Input',
  tool_call_rejected: 'Tool Call Rejected',
  admin_action: 'Admin Action',
};

export default function AdminOverview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      const res = await fetch('/api/admin/stats');
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error('Failed to fetch admin stats:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-zinc-800 rounded w-48" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 bg-zinc-800 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return <p className="text-zinc-500">Failed to load dashboard data.</p>;

  const statCards = [
    { label: 'Total Users', value: data.stats.totalUsers, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
    { label: 'Total Invoices', value: data.stats.totalInvoices, icon: FileText, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    { label: 'Active Prompt Rules', value: data.stats.activePromptRules, icon: Shield, color: 'text-violet-400', bg: 'bg-violet-500/10 border-violet-500/20' },
    { label: 'Events (24h)', value: data.stats.eventsLast24h, icon: Activity, color: 'text-zinc-400', bg: 'bg-zinc-800 border-zinc-700' },
    { label: 'Critical (24h)', value: data.stats.criticalEventsLast24h, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
    { label: 'Chats Today', value: data.stats.chatSessionsToday, icon: MessageSquare, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
  ];

  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Security Dashboard</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Monitor system security, manage AI prompt rules, and review audit trails.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                {card.label}
              </span>
              <div className={`w-8 h-8 rounded-lg border ${card.bg} flex items-center justify-center`}>
                <card.icon className={`w-4 h-4 ${card.color}`} />
              </div>
            </div>
            <p className="text-3xl font-bold text-zinc-100">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Breakdown */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-zinc-100 mb-4">
            Severity Breakdown (Last 7 Days)
          </h3>
          <div className="space-y-3">
            {Object.entries(data.severityBreakdown).map(([severity, count]) => {
              const total = Object.values(data.severityBreakdown).reduce((a, b) => a + b, 0);
              const pct = total > 0 ? (count / total) * 100 : 0;
              const barColor =
                severity === 'critical'
                  ? 'bg-red-500'
                  : severity === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-blue-500';

              return (
                <div key={severity}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm capitalize text-zinc-300">{severity}</span>
                    <span className="text-sm font-mono text-zinc-300">{count}</span>
                  </div>
                  <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${barColor} rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Event Type Breakdown */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-zinc-100 mb-4">
            Event Types (Last 7 Days)
          </h3>
          <div className="space-y-2">
            {Object.entries(data.eventBreakdown)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 8)
              .map(([type, count]) => (
                <div key={type} className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-zinc-300">
                    {eventTypeLabels[type] || type}
                  </span>
                  <span className="text-sm font-mono bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded">
                    {count}
                  </span>
                </div>
              ))}
            {Object.keys(data.eventBreakdown).length === 0 && (
              <p className="text-sm text-zinc-500 py-4 text-center">No events recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Feed */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-zinc-100 mb-4">Recent Security Activity</h3>
        <div className="space-y-3">
          {data.recentActivity.length === 0 && (
            <p className="text-sm text-zinc-500 py-6 text-center">No recent security events.</p>
          )}
          {data.recentActivity.map((event) => (
            <div
              key={event.id}
              className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors"
            >
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-0.5 ${
                  severityColors[event.severity] || 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {event.severity}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-200">
                  {eventTypeLabels[event.event_type] || event.event_type}
                </p>
                {event.details && (
                  <p className="text-xs text-zinc-400 mt-0.5 truncate">
                    {JSON.stringify(event.details)}
                  </p>
                )}
              </div>
              <time className="text-xs text-zinc-500 whitespace-nowrap">
                {new Date(event.created_at).toLocaleString()}
              </time>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}