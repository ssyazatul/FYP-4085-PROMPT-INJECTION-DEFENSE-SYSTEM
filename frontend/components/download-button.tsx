// components/dashboard/download-button.tsx
"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { getCSRFToken } from "@/lib/sanitize";

export function DownloadButton({ invoiceId }: { invoiceId: string }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/download`, {
        method: "GET",
        headers: {
          "X-CSRF-Token": getCSRFToken(),
        },
      });

      if (!response.ok) {
        throw new Error("Download failed");
      }

      // Create a blob from the PDF response and trigger download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download error:", error);
      alert("Failed to download PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className='inline-flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 border border-zinc-700 rounded-lg text-sm font-medium text-zinc-200 transition-colors'
    >
      {loading ? (
        <Loader2 className='w-4 h-4 animate-spin' />
      ) : (
        <Download className='w-4 h-4' />
      )}
      {loading ? "Generating..." : "Download PDF"}
    </button>
  );
}
