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
        let errorMsg = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMsg = errorData.error || errorData.detail || errorMsg;
        } catch {
          const text = await response.text();
          if (text) errorMsg = text;
        }
        console.error("Download failed:", response.status, errorMsg);
        alert(`Download failed: ${errorMsg}`);
        return;
      }

      const contentType = response.headers.get("Content-Type");
      if (!contentType?.includes("application/pdf")) {
        console.error("Unexpected content type:", contentType);
        alert("Download failed: Server did not return a PDF.");
        return;
      }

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
      alert("Failed to download PDF. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 transition-colors shadow-sm"
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      {loading ? "Generating..." : "Download PDF"}
    </button>
  );
}