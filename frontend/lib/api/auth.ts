// lib/api/auth.ts
// Security Measure #6: JWT Validation on every API route
import { createClient } from "@/lib/supabase/server";
import { NextRequest } from "next/server";

export interface AuthUser {
  id: string;
  email: string;
  accessToken: string;
}

/**
 * Validate the Supabase JWT from the request.
 * Returns the authenticated user or null if invalid.
 *
 * This runs on EVERY API route before forwarding to FastAPI.
 * The user_id is injected server-side — never trusted from client input.
 */
export async function validateAuth(
  request: NextRequest,
): Promise<AuthUser | null> {
  try {
    const supabase = await createClient();

    // getUser() validates the JWT with Supabase's auth server
    // This is more secure than just decoding the token locally
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    // Get the current session to extract the access token
    const {
      data: { session },
    } = await supabase.auth.getSession();

    return {
      id: user.id,
      email: user.email || "",
      accessToken: session?.access_token || "",
    };
  } catch {
    return null;
  }
}

/**
 * Create a standardized 401 response
 */
export function unauthorizedResponse(message = "Unauthorized") {
  return Response.json({ error: message }, { status: 401 });
}
