// app/dashboard/invoices/page.tsx
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { FileText, Plus } from "lucide-react";
import type { Invoice } from "@/lib/types";

const statusStyles: Record<string, string> = {
  draft: "bg-zinc-700/50 text-zinc-300",
  sent: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  paid: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  overdue: "bg-red-500/10 text-red-400 border border-red-500/20",
  cancelled: "bg-zinc-600/30 text-zinc-500",
};

export default async function InvoicesPage() {
  const supabase = await createClient();

  // RLS ensures only the authenticated user's invoices are returned
  const { data: invoices, error } = await supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch invoices:", error);
  }

  const invoiceList = (invoices as Invoice[]) || [];

  return (
    <div className='p-6 space-y-6'>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-xl font-semibold text-zinc-100'>Invoices</h1>
          <p className='text-sm text-zinc-500 mt-0.5'>
            {invoiceList.length} invoice{invoiceList.length !== 1 ? "s" : ""}{" "}
            total
          </p>
        </div>
        <Link
          href='/dashboard/chat'
          className='inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-medium text-white transition-colors'
        >
          <Plus className='w-4 h-4' />
          Create via AI
        </Link>
      </div>

      {/* Table */}
      {invoiceList.length === 0 ? (
        <div className='flex flex-col items-center justify-center py-20 text-center'>
          <div className='w-14 h-14 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center mb-4'>
            <FileText className='w-7 h-7 text-zinc-500' />
          </div>
          <h3 className='text-zinc-300 font-medium'>No invoices yet</h3>
          <p className='text-sm text-zinc-500 mt-1'>
            Use the AI chat to create your first invoice.
          </p>
        </div>
      ) : (
        <div className='bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden'>
          <table className='w-full'>
            <thead>
              <tr className='border-b border-zinc-800'>
                <th className='text-left text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                  Invoice
                </th>
                <th className='text-left text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                  Client
                </th>
                <th className='text-left text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                  Status
                </th>
                <th className='text-right text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                  Total
                </th>
                <th className='text-right text-xs font-medium text-zinc-500 uppercase tracking-wider px-5 py-3'>
                  Date
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-zinc-800'>
              {invoiceList.map((invoice) => (
                <tr
                  key={invoice.id}
                  className='hover:bg-zinc-800/50 transition-colors'
                >
                  <td className='px-5 py-4'>
                    <Link
                      href={`/dashboard/invoices/${invoice.id}`}
                      className='text-sm font-medium text-emerald-400 hover:text-emerald-300 transition-colors'
                    >
                      {invoice.invoice_number}
                    </Link>
                  </td>
                  <td className='px-5 py-4'>
                    <span className='text-sm text-zinc-300'>
                      {invoice.client_name}
                    </span>
                  </td>
                  <td className='px-5 py-4'>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                        statusStyles[invoice.status] || statusStyles.draft
                      }`}
                    >
                      {invoice.status}
                    </span>
                  </td>
                  <td className='px-5 py-4 text-right'>
                    <span className='text-sm text-zinc-200 font-medium'>
                      {invoice.currency}{" "}
                      {Number(invoice.total).toLocaleString("en-MY", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </td>
                  <td className='px-5 py-4 text-right'>
                    <span className='text-sm text-zinc-500'>
                      {new Date(invoice.issue_date).toLocaleDateString(
                        "en-MY",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
