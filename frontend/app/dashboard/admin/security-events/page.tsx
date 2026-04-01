// app/dashboard/admin/security-events/page.tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import { AlertTriangle, Search, Filter, RefreshCw, ChevronLeft, ChevronRight, Shield } from "lucide-react";

interface SecurityEvent {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  ip_address: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

const severityColors: Record<string, string> = {
  info: "bg-blue-50 text-blue-700 border border-blue-200",
  warning: "bg-amber-50 text-amber-700 border border-amber-200",
  critical: "bg-red-50 text-red-700 border border-red-200",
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

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterType, setFilterType] = useState("");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (filterSeverity) params.set("severity", filterSeverity);
      if (filterType) params.set("type", filterType);

      const res = await fetch(`/api/admin/security-events?${params}`);
      const json = await res.json();
      setEvents(json.events || []);
      setTotalPages(json.totalPages || 1);
    } catch (err) {
      console.error("Failed to fetch security events:", err);
    } finally {
      setLoading(false);
    }
  }, [page, filterSeverity, filterType]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Security Events</h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor blocked threats, failed authentications, and security violations.
          </p>
        </div>
        <button
          onClick={fetchEvents}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <select
            value={filterSeverity}
            onChange={(e) => { setFilterSeverity(e.target.value); setPage(1); }}
            className="pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 appearance-none"
          >
            <option value="">All Severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div className="relative">
          <AlertTriangle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <select
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
            className="pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 appearance-none"
          >
            <option value="">All Types</option>
            {Object.entries(eventTypeLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Events List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-12">
          <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">No security events found.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                  Severity
                </th>
                <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                  Event Type
                </th>
                <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                  User
                </th>
                <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                  IP Address
                </th>
                <th className="text-right text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <>
                  <tr
                    key={event.id}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                    onClick={() =>
                      setExpandedEvent(expandedEvent === event.id ? null : event.id)
                    }
                  >
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                          severityColors[event.severity] || "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {event.severity}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm font-medium text-slate-800">
                      {eventTypeLabels[event.event_type] || event.event_type}
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-500 font-mono">
                      {event.user_id ? `${event.user_id.slice(0, 8)}...` : "—"}
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-500">
                      {event.ip_address || "—"}
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-400 text-right">
                      {new Date(event.created_at).toLocaleString()}
                    </td>
                  </tr>
                  {expandedEvent === event.id && event.details && (
                    <tr key={`${event.id}-detail`}>
                      <td colSpan={5} className="px-5 py-3 bg-slate-50">
                        <p className="text-xs font-semibold text-slate-600 mb-1">Event Details</p>
                        <pre className="text-xs bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto max-h-40 font-mono text-slate-600">
                          {JSON.stringify(event.details, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}