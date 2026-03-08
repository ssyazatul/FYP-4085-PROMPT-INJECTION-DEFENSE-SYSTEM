# app/security/output_sanitizer.py
# Security Measure #14: AI Output Sanitization
# Strips dangerous content from AI responses before sending to frontend.
import re
import bleach


# Allowed HTML tags in AI output (for formatted responses)
ALLOWED_TAGS = ["p", "br", "strong", "em", "ul", "ol", "li", "code", "pre"]


def sanitize_ai_output(text: str) -> str:
    """
    Sanitize AI-generated content before sending to the frontend.
    
    Defends against:
    - Stored XSS via AI-generated HTML/JS
    - Data exfiltration via injected URLs
    - Markdown-based XSS
    """
    if not text:
        return ""

    # 1. Strip any script tags and event handlers
    text = re.sub(r"<script[^>]*>.*?</script>", "", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"\bon\w+\s*=", "", text, flags=re.IGNORECASE)

    # 2. Remove data: URIs (potential XSS vector)
    text = re.sub(r"data:\s*[^,;]+[;,]", "", text, flags=re.IGNORECASE)

    # 3. Remove javascript: URIs
    text = re.sub(r"javascript\s*:", "", text, flags=re.IGNORECASE)

    # 4. Use bleach to strip disallowed HTML
    text = bleach.clean(
        text,
        tags=ALLOWED_TAGS,
        attributes={},
        strip=True,
    )

    # 5. Remove any remaining suspicious patterns
    # Prevent encoded injection attempts
    text = re.sub(r"&#x?[0-9a-fA-F]+;", "", text)

    return text.strip()


def sanitize_tool_result(result: dict) -> dict:
    """
    Sanitize tool call results before including in AI context.
    Prevents the AI from being manipulated by crafted database content.
    """
    sanitized = {}
    for key, value in result.items():
        if isinstance(value, str):
            # Strip HTML from all string values
            sanitized[key] = bleach.clean(value, tags=[], strip=True)
        elif isinstance(value, dict):
            sanitized[key] = sanitize_tool_result(value)
        elif isinstance(value, list):
            sanitized[key] = [
                sanitize_tool_result(item) if isinstance(item, dict)
                else bleach.clean(str(item), tags=[], strip=True) if isinstance(item, str)
                else item
                for item in value
            ]
        else:
            sanitized[key] = value
    return sanitized