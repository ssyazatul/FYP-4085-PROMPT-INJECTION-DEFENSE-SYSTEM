'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  ShieldAlert,
  Info,
  AlertCircle,
} from 'lucide-react';

interface SecurityEvent {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  ip_address: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const severityConfig: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  info: { icon: Info, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
  warning: { icon: AlertCircle, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
  critical: { icon: ShieldAlert, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
};

const eventTypeLabels: Record<string, string> = {
  login_failed: 'Login Failed',
  login_success: 'Login Success',
  rate_limit_hit: 'Rate Limit Hit',
  prompt_injection_blocked: 'Prompt Injection Blocked',
  unauthorized_access: 'Unauthorized Access',
  invalid_signature: 'Invalid Signature',
  csrf_violation: 'CSRF Violation',
  suspicious_input: 'Suspicious Input',
  tool_call_rejected: 'Tool Call Rejected',
  admin_action: 'Admin Action',
};

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1, limit: 30, total: 0, totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '30');
      if (filterType) params.set('event_type', filterType);
      if (filterSeverity) params.set('severity', filterSeverity);
      if (dateFrom) params.set('from', new Date(dateFrom).toISOString());
      if (dateTo) params.set('to', new Date(dateTo + 'T23:59:59').toISOString());

      const res = await fetch(`/api/admin/security-events?${params}`);
      const json = await res.json();
      setEvents(json.events || []);
      setPagination(json.pagination || pagination);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, filterType, filterSeverity, dateFrom, dateTo]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function goToPage(page: number) {
    setPagination((prev) => ({ ...prev, page }));
  }

  const inputClass = "text-sm bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/40";

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Security Events</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Real-time feed of security-relevant events — failed logins, injection attempts, rate limit violations, and more.
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-end gap-3 flex-wrap p-4 bg-zinc-900 rounded-xl border border-zinc-800">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Filter className="w-4 h-4" />
          <span className="font-medium">Filters:</span>
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">Event Type</label>
          <select value={filterType} onChange={(e) => { setFilterType(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }} className={inputClass}>
            <option value="">All Types</option>
            {Object.entries(eventTypeLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">Severity</label>
          <select value={filterSeverity} onChange={(e) => { setFilterSeverity(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }} className={inputClass}>
            <option value="">All Severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">From</label>
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }} className={inputClass} />
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">To</label>
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }} className={inputClass} />
        </div>
      </div>

      {/* Events List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 bg-zinc-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-zinc-700 rounded-xl">
          <AlertTriangle className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
          <p className="text-sm text-zinc-500">No security events match your filters.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((event) => {
            const sevConf = severityConfig[event.severity] || severityConfig.info;
            const SevIcon = sevConf.icon;
            const isExpanded = expandedId === event.id;

            return (
              <div
                key={event.id}
                className={`border rounded-xl transition-all cursor-pointer ${
                  event.severity === 'critical'
                    ? 'border-red-500/20 bg-red-500/5 hover:bg-red-500/10'
                    : event.severity === 'warning'
                    ? 'border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10'
                    : 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800/80'
                }`}
                onClick={() => setExpandedId(isExpanded ? null : event.id)}
              >
                <div className="flex items-center gap-3 p-4">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${sevConf.bg}`}>
                    <SevIcon className={`w-4 h-4 ${sevConf.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-200">
                        {eventTypeLabels[event.event_type] || event.event_type}
                      </span>
                      <span className={`inline-flex px-2 py-0.5 rounded border text-xs font-medium ${sevConf.bg} ${sevConf.color}`}>
                        {event.severity}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500">
                      <time>{new Date(event.created_at).toLocaleString()}</time>
                      {event.ip_address && <span>IP: {event.ip_address}</span>}
                      {event.user_id && <span>User: {event.user_id.slice(0, 8)}...</span>}
                    </div>
                  </div>
                </div>

                {isExpanded && event.details && (
                  <div className="px-4 pb-4 pt-0">
                    <pre className="text-xs font-mono bg-zinc-950 text-emerald-300/80 p-3 rounded-lg overflow-x-auto border border-zinc-800">
                      {JSON.stringify(event.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-zinc-500">
            Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} events
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => goToPage(pagination.page - 1)} disabled={pagination.page <= 1} className="p-2 rounded-lg border border-zinc-800 hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-zinc-400">
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
              const start = Math.max(1, pagination.page - 2);
              const page = start + i;
              if (page > pagination.totalPages) return null;
              return (
                <button key={page} onClick={() => goToPage(page)} className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${page === pagination.page ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'border border-zinc-800 hover:bg-zinc-800 text-zinc-400'}`}>
                  {page}
                </button>
              );
            })}
            <button onClick={() => goToPage(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="p-2 rounded-lg border border-zinc-800 hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-zinc-400">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}