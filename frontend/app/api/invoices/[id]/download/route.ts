// app/api/invoices/[id]/download/route.ts
// Security Measures: #6 JWT, #7 Rate Limit, #9 Request Signing
// Proxies the PDF download request to FastAPI which generates the PDF.
import { NextRequest } from "next/server";
import { validateAuth, unauthorizedResponse } from "@/lib/api/auth";
import { checkRateLimit, rateLimitExceeded } from "@/lib/api/rate-limit";
import { corsHeaders } from "@/lib/api/security";
import { signedFetch } from "@/lib/api/request-signing";

const DOWNLOAD_RATE_LIMIT = {
  limit: 10,
  windowSeconds: 60,
};

// --- GET /api/invoices/[id]/download ---
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // 1. Auth check
  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  // 2. Rate limit (stricter for downloads — PDF generation is expensive)
  const rateKey = `download:${user.id}`;
  const rateResult = checkRateLimit(rateKey, DOWNLOAD_RATE_LIMIT);
  if (!rateResult.success) return rateLimitExceeded(rateResult);

  try {
    // 3. Forward to FastAPI with signed request
    const backendResponse = await signedFetch(`/invoices/${id}/download`, {
      method: "GET",
      userId: user.id,
      userEmail: user.email,
    });

    if (!backendResponse.ok) {
      const errorData = await backendResponse.json().catch(() => ({}));
      return Response.json(
        {
          error: (errorData as { detail?: string }).detail || "Download failed",
        },
        { status: backendResponse.status, headers: corsHeaders(request) },
      );
    }

    // 4. Stream the PDF back to the client
    const pdfBuffer = await backendResponse.arrayBuffer();

    return new Response(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="invoice-${id}.pdf"`,
        "Content-Length": pdfBuffer.byteLength.toString(),
        // Security: Prevent MIME type sniffing
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Download error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}
