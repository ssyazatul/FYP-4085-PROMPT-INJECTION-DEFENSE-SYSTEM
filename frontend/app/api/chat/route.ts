// app/api/chat/route.ts
// Security Measures: #6 JWT, #7 Rate Limit, #8 CORS, #9 Request Signing, #10 Size Limit
import { NextRequest } from "next/server";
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
import { signedFetch } from "@/lib/api/request-signing";

// Rate limit config for chat endpoint (stricter than general API)
const CHAT_RATE_LIMIT = {
  limit: parseInt(process.env.RATE_LIMIT_CHAT || "20"),
  windowSeconds: 60,
};

// --- OPTIONS (Preflight) ---
export async function OPTIONS(request: NextRequest) {
  return handlePreflight(request);
}

// --- POST /api/chat ---
export async function POST(request: NextRequest) {
  // 1. Run security checks (CORS, CSRF, size limit)
  const securityCheck = runSecurityChecks(request);
  if (!securityCheck.passed) {
    return Response.json(
      { error: securityCheck.error },
      { status: securityCheck.status, headers: corsHeaders(request) },
    );
  }

  // 2. Validate JWT (Security Measure #6)
  const user = await validateAuth(request);
  if (!user) {
    return unauthorizedResponse();
  }

  // 3. Rate limiting (Security Measure #7)
  const rateKey = `chat:${user.id}`;
  const rateResult = checkRateLimit(rateKey, CHAT_RATE_LIMIT);
  if (!rateResult.success) {
    return rateLimitExceeded(rateResult);
  }

  try {
    // 4. Parse request body
    const body = await request.json();
    const { message, session_id } = body;

    if (!message || typeof message !== "string") {
      return Response.json(
        { error: "Message is required and must be a string" },
        { status: 400, headers: corsHeaders(request) },
      );
    }

    // 5. Forward to FastAPI with HMAC signature (Security Measure #9)
    // user_id is injected server-side — NEVER from client input
     console.log(
       "Sending to FastAPI:",
       process.env.NEXT_PUBLIC_AI_BACKEND_URL || "http://localhost:8000",
     );

     const backendResponse = await signedFetch("/chat", {
       method: "POST",
       body: {
         message,
         session_id: session_id || null,
         user_id: user.id,
       },
       userId: user.id,
       userEmail: user.email,
     });

     console.log("FastAPI response status:", backendResponse.status);
     const responseText = await backendResponse.text();
     console.log("FastAPI response body:", responseText);

     if (!backendResponse.ok) {
       return Response.json(
         { error: responseText || "AI backend error" },
         {
           status: backendResponse.status,
           headers: {
             ...corsHeaders(request),
             ...rateLimitHeaders(rateResult),
           },
         },
       );
     }

     const data = JSON.parse(responseText);

    return Response.json(data, {
      headers: {
        ...corsHeaders(request),
        ...rateLimitHeaders(rateResult),
      },
    });
  } catch (error) {
    // Security Measure #30: No internal details leaked
    console.error("Chat API error:", error);
    return Response.json(
      { error: "An internal error occurred" },
      { status: 500, headers: corsHeaders(request) },
    );
  }
}
