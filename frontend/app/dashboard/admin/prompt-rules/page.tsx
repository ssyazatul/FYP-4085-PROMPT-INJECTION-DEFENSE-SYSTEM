// app/dashboard/admin/prompt-rules/page.tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Shield,
  AlertTriangle,
  Filter,
  Search,
} from "lucide-react";

interface PromptRule {
  id: string;
  rule_name: string;
  rule_type: string;
  rule_content: string;
  description: string | null;
  is_active: boolean;
  priority: number;
  created_at: string;
  updated_at: string;
}

const ruleTypeConfig: Record<string, { label: string; color: string; bg: string }> = {
  system_prompt: { label: "System Prompt", color: "text-blue-700", bg: "bg-blue-50 border border-blue-200" },
  blocked_pattern: { label: "Blocked Pattern", color: "text-red-700", bg: "bg-red-50 border border-red-200" },
  allowed_pattern: { label: "Allowed Pattern", color: "text-emerald-700", bg: "bg-emerald-50 border border-emerald-200" },
  injection_filter: { label: "Injection Filter", color: "text-amber-700", bg: "bg-amber-50 border border-amber-200" },
};

const emptyForm = {
  rule_name: "",
  rule_type: "system_prompt",
  rule_content: "",
  description: "",
  priority: 0,
  is_active: true,
};

export default function PromptRulesPage() {
  const [rules, setRules] = useState<PromptRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingRule, setEditingRule] = useState<PromptRule | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchRules = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterType) params.set("type", filterType);
      const res = await fetch(`/api/admin/prompt-rules?${params}`);
      const json = await res.json();
      setRules(json.rules || []);
    } catch (err) {
      console.error("Failed to fetch rules:", err);
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  function openCreate() {
    setEditingRule(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEdit(rule: PromptRule) {
    setEditingRule(rule);
    setForm({
      rule_name: rule.rule_name,
      rule_type: rule.rule_type,
      rule_content: rule.rule_content,
      description: rule.description || "",
      priority: rule.priority,
      is_active: rule.is_active,
    });
    setShowModal(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const url = editingRule
        ? `/api/admin/prompt-rules/${editingRule.id}`
        : "/api/admin/prompt-rules";

      const res = await fetch(url, {
        method: editingRule ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        setShowModal(false);
        fetchRules();
      }
    } catch (err) {
      console.error("Failed to save rule:", err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/admin/prompt-rules/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDeleteConfirm(null);
        fetchRules();
      }
    } catch (err) {
      console.error("Failed to delete rule:", err);
    }
  }

  async function toggleActive(rule: PromptRule) {
    try {
      await fetch(`/api/admin/prompt-rules/${rule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !rule.is_active }),
      });
      fetchRules();
    } catch (err) {
      console.error("Failed to toggle rule:", err);
    }
  }

  const filteredRules = rules.filter((rule) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        rule.rule_name.toLowerCase().includes(q) ||
        rule.rule_content.toLowerCase().includes(q) ||
        (rule.description || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Prompt Rules</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage system prompt rules, injection filters, and blocked patterns used by the AI backend.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 rounded-lg text-sm font-medium text-white transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Rule
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search rules..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 appearance-none"
          >
            <option value="">All Types</option>
            <option value="system_prompt">System Prompt</option>
            <option value="blocked_pattern">Blocked Pattern</option>
            <option value="allowed_pattern">Allowed Pattern</option>
            <option value="injection_filter">Injection Filter</option>
          </select>
        </div>
      </div>

      {/* Rules List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredRules.length === 0 ? (
        <div className="text-center py-12">
          <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">No prompt rules found.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRules.map((rule) => {
            const typeConfig = ruleTypeConfig[rule.rule_type] || {
              label: rule.rule_type,
              color: "text-slate-600",
              bg: "bg-slate-50 border border-slate-200",
            };

            return (
              <div
                key={rule.id}
                className={`bg-white border border-slate-200 rounded-xl p-5 shadow-sm ${
                  !rule.is_active ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {rule.rule_name}
                      </h3>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeConfig.bg} ${typeConfig.color}`}
                      >
                        {typeConfig.label}
                      </span>
                      {!rule.is_active && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-400 border border-slate-200">
                          Disabled
                        </span>
                      )}
                    </div>
                    {rule.description && (
                      <p className="text-xs text-slate-500 mb-2">
                        {rule.description}
                      </p>
                    )}
                    <pre className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto max-h-24 font-mono">
                      {rule.rule_content}
                    </pre>
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                      <span>Priority: {rule.priority}</span>
                      <span>
                        Updated:{" "}
                        {new Date(rule.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => toggleActive(rule)}
                      className={`p-2 rounded-lg transition-colors ${
                        rule.is_active
                          ? "text-emerald-600 hover:bg-emerald-50"
                          : "text-slate-400 hover:bg-slate-100"
                      }`}
                      title={rule.is_active ? "Disable" : "Enable"}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEdit(rule)}
                      className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {deleteConfirm === rule.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(rule.id)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteConfirm(rule.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg mx-4 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingRule ? "Edit Rule" : "Create Rule"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Rule Name</label>
                <input
                  value={form.rule_name}
                  onChange={(e) => setForm({ ...form, rule_name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                  placeholder="e.g., Block SQL injection attempts"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Type</label>
                  <select
                    value={form.rule_type}
                    onChange={(e) => setForm({ ...form, rule_type: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                  >
                    <option value="system_prompt">System Prompt</option>
                    <option value="blocked_pattern">Blocked Pattern</option>
                    <option value="allowed_pattern">Allowed Pattern</option>
                    <option value="injection_filter">Injection Filter</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Priority</label>
                  <input
                    type="number"
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: parseInt(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Content</label>
                <textarea
                  value={form.rule_content}
                  onChange={(e) => setForm({ ...form, rule_content: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 resize-none"
                  placeholder="Rule content or regex pattern..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                  placeholder="Optional description..."
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-sm text-slate-700">Active</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !form.rule_name || !form.rule_content}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg text-sm font-medium text-white transition-colors shadow-sm"
              >
                {saving ? "Saving..." : editingRule ? "Update" : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}