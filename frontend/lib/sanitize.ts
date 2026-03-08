// lib/sanitize.ts
// Security Measures: #2 Input Sanitization, #9 Client-side sanitization
import DOMPurify from "dompurify";

/**
 * Sanitize user input — strips all HTML tags and dangerous content.
 * Use on all text inputs before sending to backend.
 */
export function sanitizeInput(input: string): string {
  if (!input) return "";

  // Strip all HTML tags (plain text only for chat/form inputs)
  const cleaned = DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [], // No HTML allowed
    ALLOWED_ATTR: [], // No attributes allowed
  });

  // Additional hardening: trim excessive whitespace
  return cleaned.trim().replace(/\s+/g, " ");
}

/**
 * Sanitize AI output — allows safe formatting tags only.
 * Use when rendering AI responses in the chat.
 */
export function sanitizeAIOutput(html: string): string {
  if (!html) return "";

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "strong", "em", "ul", "ol", "li", "code", "pre"],
    ALLOWED_ATTR: [],
  });
}

/**
 * Validate and sanitize invoice-related inputs
 */
export function sanitizeInvoiceInput(data: {
  client_name?: string;
  client_email?: string;
  client_address?: string;
  notes?: string;
}) {
  return {
    client_name: sanitizeInput(data.client_name || ""),
    client_email: sanitizeInput(data.client_email || ""),
    client_address: sanitizeInput(data.client_address || ""),
    notes: sanitizeInput(data.notes || ""),
  };
}

/**
 * Get CSRF token from cookie (for including in state-changing requests)
 */
export function getCSRFToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : "";
}
