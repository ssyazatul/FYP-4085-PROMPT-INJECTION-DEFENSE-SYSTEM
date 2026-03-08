// app/dashboard/invoices/[id]/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  ArrowLeft,
  Download,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FileEdit,
} from "lucide-react";
import type { Invoice, InvoiceItem } from "@/lib/types";
import { DownloadButton } from "@/components/download-button";

const statusConfig: Record<
  string,
  { icon: React.ElementType; color: string; bg: string }
> = {
  draft: { icon: FileEdit, color: "text-zinc-400", bg: "bg-zinc-700/50" },
  sent: { icon: Clock, color: "text-blue-400", bg: "bg-blue-500/10" },
  paid: {
    icon: CheckCircle2,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  overdue: { icon: AlertCircle, color: "text-red-400", bg: "bg-red-500/10" },
  cancelled: { icon: XCircle, color: "text-zinc-500", bg: "bg-zinc-600/30" },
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
    <div className='p-6 max-w-4xl space-y-6'>
      {/* Back + Actions */}
      <div className='flex items-center justify-between'>
        <Link
          href='/dashboard/invoices'
          className='inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors'
        >
          <ArrowLeft className='w-4 h-4' />
          Back to invoices
        </Link>
        <DownloadButton invoiceId={id}/>
      </div>

      {/* Invoice Header Card */}
      <div className='bg-zinc-900 border border-zinc-800 rounded-xl p-6'>
        <div className='flex items-start justify-between mb-6'>
          <div>
            <h1 className='text-2xl font-bold text-zinc-100'>
              {inv.invoice_number}
            </h1>
            <p className='text-sm text-zinc-500 mt-1'>
              Issued{" "}
              {new Date(inv.issue_date).toLocaleDateString("en-MY", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium capitalize ${status.bg} ${status.color}`}
          >
            <StatusIcon className='w-3.5 h-3.5' />
            {inv.status}
          </div>
        </div>

        {/* Client Info */}
        <div className='grid grid-cols-2 gap-6'>
          <div>
            <p className='text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1.5'>
              Bill To
            </p>
            <p className='text-sm text-zinc-200 font-medium'>
              {inv.client_name}
            </p>
            {inv.client_email && (
              <p className='text-sm text-zinc-400'>{inv.client_email}</p>
            )}
            {inv.client_address && (
              <p className='text-sm text-zinc-400 mt-1'>{inv.client_address}</p>
            )}
          </div>
          <div className='text-right'>
            <p className='text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1.5'>
              Due Date
            </p>
            <p className='text-sm text-zinc-200'>
              {inv.due_date
                ? new Date(inv.due_date).toLocaleDateString("en-MY", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "No due date"}
            </p>
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className='bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden'>
        <table className='w-full'>
          <thead>
            <tr className='border-b border-zinc-800'>
              <th className='text-left text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                Description
              </th>
              <th className='text-right text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                Qty
              </th>
              <th className='text-right text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                Unit Price
              </th>
              <th className='text-right text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                Amount
              </th>
            </tr>
          </thead>
          <tbody className='divide-y divide-zinc-800'>
            {(inv.invoice_items || [])
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((item) => (
                <tr key={item.id}>
                  <td className='px-5 py-4 text-sm text-zinc-200'>
                    {item.description}
                  </td>
                  <td className='px-5 py-4 text-sm text-zinc-400 text-right'>
                    {item.quantity}
                  </td>
                  <td className='px-5 py-4 text-sm text-zinc-400 text-right'>
                    {inv.currency}{" "}
                    {Number(item.unit_price).toLocaleString("en-MY", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className='px-5 py-4 text-sm text-zinc-200 text-right font-medium'>
                    {inv.currency}{" "}
                    {Number(item.amount).toLocaleString("en-MY", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className='border-t border-zinc-800 px-5 py-4 space-y-2'>
          <div className='flex justify-between text-sm'>
            <span className='text-zinc-500'>Subtotal</span>
            <span className='text-zinc-300'>
              {inv.currency}{" "}
              {Number(inv.subtotal).toLocaleString("en-MY", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
          <div className='flex justify-between text-sm'>
            <span className='text-zinc-500'>Tax ({inv.tax_rate}%)</span>
            <span className='text-zinc-300'>
              {inv.currency}{" "}
              {Number(inv.tax_amount).toLocaleString("en-MY", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
          <div className='flex justify-between text-base font-semibold pt-2 border-t border-zinc-800'>
            <span className='text-zinc-200'>Total</span>
            <span className='text-emerald-400'>
              {inv.currency}{" "}
              {Number(inv.total).toLocaleString("en-MY", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Notes */}
      {inv.notes && (
        <div className='bg-zinc-900 border border-zinc-800 rounded-xl p-5'>
          <p className='text-xs font-medium text-zinc-500 uppercase tracking-wider mb-2'>
            Notes
          </p>
          <p className='text-sm text-zinc-300 whitespace-pre-wrap'>
            {inv.notes}
          </p>
        </div>
      )}
    </div>
  );
}
