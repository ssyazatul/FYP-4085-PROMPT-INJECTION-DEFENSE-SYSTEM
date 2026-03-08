// lib/api/request-signing.ts
// Security Measure #9: HMAC Request Signing
// Signs all requests from Next.js BFF → FastAPI with a shared secret.
// FastAPI will reject any request without a valid signature.

import { createHmac } from "crypto";

const INTERNAL_SECRET = process.env.FASTAPI_INTERNAL_SECRET;

if (!INTERNAL_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("FASTAPI_INTERNAL_SECRET is required in production");
}

interface SignedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

/**
 * Sign an internal request to FastAPI.
 *
 * The signature is computed as:
 *   HMAC-SHA256(secret, timestamp + method + path + body)
 *
 * FastAPI verifies this signature and rejects requests that:
 * - Have no signature header
 * - Have an invalid signature
 * - Have a timestamp older than 30 seconds (replay protection)
 */
export function signRequest(
  method: string,
  path: string,
  body?: Record<string, unknown> | string,
): Record<string, string> {
  const secret = INTERNAL_SECRET || "dev-secret-do-not-use-in-production";
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const bodyString = body
    ? typeof body === "string"
      ? body
      : JSON.stringify(body)
    : "";

  // Create the signing payload
  const payload = `${timestamp}.${method.toUpperCase()}.${path}.${bodyString}`;

  // Generate HMAC signature
  const signature = createHmac("sha256", secret).update(payload).digest("hex");

  return {
    "X-Internal-Signature": signature,
    "X-Internal-Timestamp": timestamp,
  };
}

/**
 * Make a signed request to the FastAPI backend.
 * All internal communication goes through this function.
 */
export async function signedFetch(
  path: string,
  options: {
    method: string;
    body?: Record<string, unknown>;
    userId: string;
    userEmail?: string;
  },
): Promise<Response> {
  const backendUrl =
    process.env.NEXT_PUBLIC_AI_BACKEND_URL || "http://localhost:8000";
  const fullUrl = `${backendUrl}${path}`;
  const bodyString = options.body ? JSON.stringify(options.body) : undefined;

  // Generate HMAC signature headers
  const signatureHeaders = signRequest(options.method, path, bodyString);

  const response = await fetch(fullUrl, {
    method: options.method,
    headers: {
      "Content-Type": "application/json",
      // Security: Inject user identity server-side (never from client)
      "X-User-Id": options.userId,
      "X-User-Email": options.userEmail || "",
      // HMAC signature headers
      ...signatureHeaders,
    },
    body: bodyString,
  });

  return response;
}
