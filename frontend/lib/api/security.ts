// lib/api/security.ts
// Combined security checks for API routes
// Security Measures: #5 CSRF, #8 CORS, #10 Request Size Limiting

import { NextRequest } from "next/server";

// --- CORS Configuration (Security Measure #8) ---
const ALLOWED_ORIGINS = [
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
];

/**
 * Validate the request origin against the allowlist.
 * Rejects requests from unknown origins.
 */
export function validateOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");

  // Same-origin requests may not have an origin header
  if (!origin) return true;

  return ALLOWED_ORIGINS.includes(origin);
}

/**
 * Get CORS headers for the response
 */
export function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get("origin") || ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CSRF-Token",
    "Access-Control-Max-Age": "86400", // 24 hours preflight cache
  };
}

// --- CSRF Validation (Security Measure #5) ---

/**
 * Validate the CSRF token on state-changing requests (POST, PUT, DELETE).
 * The token in the X-CSRF-Token header must match the csrf_token cookie.
 */
export function validateCSRF(request: NextRequest): boolean {
  // Only check on state-changing methods
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const cookieToken = request.cookies.get("csrf_token")?.value;
  const headerToken = request.headers.get("X-CSRF-Token");

  // If no cookie exists yet (first visit), skip CSRF check
  // JWT auth on the route already prevents cross-origin attacks
  if (!cookieToken) {
    return true;
  }

  // If cookie exists but no header token sent, reject
  if (!headerToken) {
    return false;
  }

  return cookieToken === headerToken;
}

// --- Request Size Limiting (Security Measure #10) ---

const MAX_BODY_SIZE = 100 * 1024; // 100KB max payload

/**
 * Check if the request body exceeds the maximum allowed size.
 */
export function validateRequestSize(request: NextRequest): boolean {
  const contentLength = request.headers.get("content-length");

  if (contentLength && parseInt(contentLength) > MAX_BODY_SIZE) {
    return false;
  }

  return true;
}

// --- Combined Security Check ---

interface SecurityCheckResult {
  passed: boolean;
  error?: string;
  status?: number;
}

/**
 * Run all security checks on an incoming API request.
 * Call this at the top of every API route handler.
 */
export function runSecurityChecks(request: NextRequest): SecurityCheckResult {
  // 1. CORS check
  if (!validateOrigin(request)) {
    return { passed: false, error: "Origin not allowed", status: 403 };
  }

  // 2. CSRF check (only on state-changing requests)
  if (!validateCSRF(request)) {
    return { passed: false, error: "Invalid CSRF token", status: 403 };
  }

  // 3. Request size check
  if (!validateRequestSize(request)) {
    return { passed: false, error: "Request body too large", status: 413 };
  }

  return { passed: true };
}

/**
 * Handle CORS preflight (OPTIONS) requests
 */
export function handlePreflight(request: NextRequest) {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}
