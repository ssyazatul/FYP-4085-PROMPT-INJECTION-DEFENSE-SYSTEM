// app/api/invoices/route.ts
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

// --- GET /api/invoices ---
export async function GET(request: NextRequest) {
  // 1. Auth check
  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  // 2. Rate limit
  const rateKey = `invoices:get:${user.id}`;
  const rateResult = checkRateLimit(rateKey, API_RATE_LIMIT);
  if (!rateResult.success) return rateLimitExceeded(rateResult);

  try {
    const supabase = await createClient();

    // Parse query params for filtering
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);
    const offset = (page - 1) * limit;

    // Build query — RLS ensures user can only see their own invoices
    let query = supabase
      .from("invoices")
      .select("*, invoice_items(*)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq("status", status);
    }
    if (search) {
      query = query.or(
        `client_name.ilike.%${search}%,invoice_number.ilike.%${search}%`,
      );
    }

    const { data, count, error } = await query;

    if (error) {
      console.error("Invoice fetch error:", error);
      return Response.json(
        { error: "Failed to fetch invoices" },
        { status: 500, headers: corsHeaders(request) },
      );
    }

    return Response.json(
      {
        invoices: data || [],
        total: count || 0,
        page,
        limit,
      },
      {
        headers: {
          ...corsHeaders(request),
          ...rateLimitHeaders(rateResult),
        },
      },
    );
  } catch (error) {
    console.error("Invoice API error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}

// --- POST /api/invoices ---
export async function POST(request: NextRequest) {
  // 1. Security checks (CORS, CSRF, size)
  const securityCheck = runSecurityChecks(request);
  if (!securityCheck.passed) {
    return Response.json(
      { error: securityCheck.error },
      { status: securityCheck.status, headers: corsHeaders(request) },
    );
  }

  // 2. Auth check
  const user = await validateAuth(request);
  if (!user) return unauthorizedResponse();

  // 3. Rate limit
  const rateKey = `invoices:post:${user.id}`;
  const rateResult = checkRateLimit(rateKey, API_RATE_LIMIT);
  if (!rateResult.success) return rateLimitExceeded(rateResult);

  try {
    const body = await request.json();
    const supabase = await createClient();

    // Inject user_id server-side (Security Measure #13)
    const invoiceData = {
      user_id: user.id,
      client_name: body.client_name,
      client_email: body.client_email || "",
      client_address: body.client_address || "",
      tax_rate: body.tax_rate || 0,
      notes: body.notes || "",
      status: "draft" as const,
      issue_date: body.issue_date || new Date().toISOString().split("T")[0],
      due_date: body.due_date || null,
    };

    // Create invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .insert(invoiceData)
      .select()
      .single();

    if (invoiceError) {
      console.error("Invoice create error:", invoiceError);
      return Response.json(
        { error: "Failed to create invoice" },
        { status: 500, headers: corsHeaders(request) },
      );
    }

    // Create line items if provided
    if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      const items = body.items.map(
        (
          item: { description: string; quantity: number; unit_price: number },
          index: number,
        ) => ({
          invoice_id: invoice.id,
          description: item.description,
          quantity: item.quantity || 1,
          unit_price: item.unit_price || 0,
          sort_order: index,
        }),
      );

      const { error: itemsError } = await supabase
        .from("invoice_items")
        .insert(items);

      if (itemsError) {
        console.error("Invoice items error:", itemsError);
        // Invoice was created but items failed — still return the invoice
      }
    }

    // Fetch the complete invoice with items and recalculated totals
    const { data: complete } = await supabase
      .from("invoices")
      .select("*, invoice_items(*)")
      .eq("id", invoice.id)
      .single();

    return Response.json(
      { invoice: complete },
      {
        status: 201,
        headers: {
          ...corsHeaders(request),
          ...rateLimitHeaders(rateResult),
        },
      },
    );
  } catch (error) {
    console.error("Invoice create API error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}
