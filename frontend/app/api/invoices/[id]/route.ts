// app/api/invoices/[id]/route.ts
// Security Measures: #6 JWT, #7 Rate Limit, #8 CORS, #10 Size Limit
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateAuth, unauthorizedResponse } from "@/lib/api/auth";
import {
  checkRateLimit,
  rateLimitExceeded,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import {
  runSecurityChecks,
  corsHeaders,
  handlePreflight,
} from "@/lib/api/security";

const API_RATE_LIMIT = {
  limit: parseInt(process.env.RATE_LIMIT_API || "60"),
  windowSeconds: 60,
};

// --- OPTIONS ---
export async function OPTIONS(request: NextRequest) {
  return handlePreflight(request);
}

// --- GET /api/invoices/[id] ---
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  const rateKey = `invoices:get:${user.id}`;
  const rateResult = checkRateLimit(rateKey, API_RATE_LIMIT);
  if (!rateResult.success) return rateLimitExceeded(rateResult);

  try {
    const supabase = await createClient();

    // RLS ensures only owner can read
    const { data, error } = await supabase
      .from("invoices")
      .select("*, invoice_items(*)")
      .eq("id", id)
      .single();

    if (error || !data) {
      return Response.json(
        { error: "Invoice not found" },
        { status: 404, headers: corsHeaders(request) },
      );
    }

    return Response.json(
      { invoice: data },
      { headers: { ...corsHeaders(request), ...rateLimitHeaders(rateResult) } },
    );
  } catch (error) {
    console.error("Invoice detail error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}

// --- PUT /api/invoices/[id] ---
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const securityCheck = runSecurityChecks(request);
  if (!securityCheck.passed) {
    return Response.json(
      { error: securityCheck.error },
      { status: securityCheck.status, headers: corsHeaders(request) },
    );
  }

  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  const rateKey = `invoices:put:${user.id}`;
  const rateResult = checkRateLimit(rateKey, API_RATE_LIMIT);
  if (!rateResult.success) return rateLimitExceeded(rateResult);

  try {
    const body = await request.json();
    const supabase = await createClient();

    // Only allow updating specific fields (whitelist approach)
    const allowedFields: Record<string, unknown> = {};
    const updatable = [
      "status",
      "client_name",
      "client_email",
      "client_address",
      "tax_rate",
      "notes",
      "due_date",
    ];

    for (const field of updatable) {
      if (field in body) {
        allowedFields[field] = body[field];
      }
    }

    // RLS ensures only owner can update
    const { data, error } = await supabase
      .from("invoices")
      .update(allowedFields)
      .eq("id", id)
      .select("*, invoice_items(*)")
      .single();

    if (error || !data) {
      return Response.json(
        { error: "Invoice not found or update failed" },
        { status: 404, headers: corsHeaders(request) },
      );
    }

    return Response.json(
      { invoice: data },
      { headers: { ...corsHeaders(request), ...rateLimitHeaders(rateResult) } },
    );
  } catch (error) {
    console.error("Invoice update error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}

// --- DELETE /api/invoices/[id] ---
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const securityCheck = runSecurityChecks(request);
  if (!securityCheck.passed) {
    return Response.json(
      { error: securityCheck.error },
      { status: securityCheck.status, headers: corsHeaders(request) },
    );
  }

  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  try {
    const supabase = await createClient();

    // RLS ensures only owner can delete
    const { error } = await supabase.from("invoices").delete().eq("id", id);

    if (error) {
      return Response.json(
        { error: "Invoice not found or delete failed" },
        { status: 404, headers: corsHeaders(request) },
      );
    }

    return Response.json({ success: true }, { headers: corsHeaders(request) });
  } catch (error) {
    console.error("Invoice delete error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}
