// app/dashboard/invoices/[id]/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, Clock, CheckCircle2, AlertCircle, XCircle, FileEdit } from "lucide-react";
import { DownloadButton } from "@/components/dashboard/download-button";
import type { Invoice, InvoiceItem } from "@/lib/types";

const statusConfig: Record<
  string,
  { icon: React.ElementType; color: string; bg: string }
> = {
  draft: { icon: FileEdit, color: "text-slate-600", bg: "bg-slate-100" },
  sent: { icon: Clock, color: "text-blue-700", bg: "bg-blue-50" },
  paid: { icon: CheckCircle2, color: "text-emerald-700", bg: "bg-emerald-50" },
  overdue: { icon: AlertCircle, color: "text-red-700", bg: "bg-red-50" },
  cancelled: { icon: XCircle, color: "text-slate-400", bg: "bg-slate-100" },
};

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // RLS ensures user can only see their own invoice
  const { data: invoice, error } = await supabase
    .from("invoices")
    .select("*, invoice_items(*)")
    .eq("id", id)
    .single();

  if (error || !invoice) {
    notFound();
  }

  const inv = invoice as Invoice & { invoice_items: InvoiceItem[] };
  const status = statusConfig[inv.status] || statusConfig.draft;
  const StatusIcon = status.icon;

  return (
    <div className="p-6 max-w-4xl space-y-6">
      {/* Back + Actions */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/invoices"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to invoices
        </Link>
        <DownloadButton invoiceId={inv.id} />
      </div>

      {/* Invoice Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {inv.invoice_number}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Issued {new Date(inv.issue_date).toLocaleDateString("en-MY", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${status.bg} ${status.color}`}>
            <StatusIcon className="w-3.5 h-3.5" />
            <span className="text-xs font-semibold capitalize">{inv.status}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
              Client
            </p>
            <p className="text-sm font-medium text-slate-900">{inv.client_name}</p>
            {inv.client_email && (
              <p className="text-sm text-slate-500">{inv.client_email}</p>
            )}
            {inv.client_address && (
              <p className="text-sm text-slate-500 mt-1 whitespace-pre-line">
                {inv.client_address}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
              Due Date
            </p>
            <p className="text-sm font-medium text-slate-900">
              {inv.due_date
                ? new Date(inv.due_date).toLocaleDateString("en-MY", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "Not set"}
            </p>
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                Description
              </th>
              <th className="text-right text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                Qty
              </th>
              <th className="text-right text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                Unit Price
              </th>
              <th className="text-right text-xs font-medium text-slate-500 uppercase tracking-wider px-5 py-3">
                Amount
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(inv.invoice_items || [])
              .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
              .map((item, idx) => (
                <tr key={idx}>
                  <td className="px-5 py-3 text-sm text-slate-800">
                    {item.description}
                  </td>
                  <td className="px-5 py-3 text-sm text-slate-600 text-right">
                    {Number(item.quantity)}
                  </td>
                  <td className="px-5 py-3 text-sm text-slate-600 text-right">
                    {Number(item.unit_price).toLocaleString("en-MY", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-5 py-3 text-sm text-slate-900 font-medium text-right">
                    {Number(item.amount).toLocaleString("en-MY", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
          <div className="flex justify-end space-y-1">
            <div className="w-64 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="text-slate-700">
                  {inv.currency}{" "}
                  {Number(inv.subtotal).toLocaleString("en-MY", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">
                  Tax ({Number(inv.tax_rate)}%)
                </span>
                <span className="text-slate-700">
                  {inv.currency}{" "}
                  {Number(inv.tax_amount).toLocaleString("en-MY", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold border-t border-slate-300 pt-2">
                <span className="text-slate-900">Total</span>
                <span className="text-slate-900">
                  {inv.currency}{" "}
                  {Number(inv.total).toLocaleString("en-MY", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Notes */}
      {inv.notes && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Notes</h3>
          <p className="text-sm text-slate-600 whitespace-pre-line">{inv.notes}</p>
        </div>
      )}
    </div>
  );
}