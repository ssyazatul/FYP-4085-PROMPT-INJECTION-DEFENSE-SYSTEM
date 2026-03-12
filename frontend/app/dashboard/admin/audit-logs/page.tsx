'use client';

import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Filter, Activity } from 'lucide-react';

interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  profiles?: { email: string } | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1, limit: 30, total: 0, totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState('');
  const [filterResource, setFilterResource] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '30');
      if (filterAction) params.set('action', filterAction);
      if (filterResource) params.set('resource_type', filterResource);
      if (dateFrom) params.set('from', new Date(dateFrom).toISOString());
      if (dateTo) params.set('to', new Date(dateTo + 'T23:59:59').toISOString());

      const res = await fetch(`/api/admin/audit-logs?${params}`);
      const json = await res.json();
      setLogs(json.logs || []);
      setPagination(json.pagination || pagination);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, filterAction, filterResource, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  function goToPage(page: number) {
    setPagination((prev) => ({ ...prev, page }));
  }

  const actionColors: Record<string, string> = {
    INSERT: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    UPDATE: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
    DELETE: 'bg-red-500/10 text-red-400 border border-red-500/20',
  };

  const inputClass = "text-sm bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/40";

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Audit Logs</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Immutable record of all data operations performed in the system.
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-end gap-3 flex-wrap p-4 bg-zinc-900 rounded-xl border border-zinc-800">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Filter className="w-4 h-4" />
          <span className="font-medium">Filters:</span>
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">Action</label>
          <select
            value={filterAction}
            onChange={(e) => { setFilterAction(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
            className={inputClass}
          >
            <option value="">All Actions</option>
            <option value="INSERT">INSERT</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">Resource</label>
          <select
            value={filterResource}
            onChange={(e) => { setFilterResource(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
            className={inputClass}
          >
            <option value="">All Resources</option>
            <option value="invoice">Invoice</option>
            <option value="invoice_item">Invoice Item</option>
            <option value="prompt_rule">Prompt Rule</option>
            <option value="chat_message">Chat Message</option>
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

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 bg-zinc-800 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-zinc-700 rounded-xl">
          <Activity className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
          <p className="text-sm text-zinc-500">No audit logs match your filters.</p>
        </div>
      ) : (
        <div className="border border-zinc-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-900 border-b border-zinc-800">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Timestamp</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">User</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Action</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Resource</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-900/50 transition-colors">
                    <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap font-mono">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300 whitespace-nowrap">
                      {log.profiles?.email || log.user_id?.slice(0, 8) || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${actionColors[log.action] || 'bg-zinc-800 text-zinc-400'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {log.resource_type}
                      {log.resource_id && <span className="text-zinc-600 ml-1">#{log.resource_id.slice(0, 8)}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500 max-w-xs truncate">
                      {log.details ? JSON.stringify(log.details) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-zinc-500">
            Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} logs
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