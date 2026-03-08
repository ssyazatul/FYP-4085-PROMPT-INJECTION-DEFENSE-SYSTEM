# app/security/rate_limiter.py
# Security Measure #7: Per-user rate limiting on the AI backend
import time
from collections import defaultdict
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.config import get_settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    In-memory per-user rate limiter.
    Uses X-User-Id header (set by the BFF layer) for per-user tracking.
    Falls back to IP-based limiting for unsigned requests.
    """

    def __init__(self, app):
        super().__init__(app)
        self.requests: dict[str, list[float]] = defaultdict(list)
        self.settings = get_settings()

    async def dispatch(self, request: Request, call_next):
        # Skip health check
        if request.url.path == "/health":
            return await call_next(request)

        # Identify the requester
        user_id = request.headers.get("X-User-Id")
        client_ip = request.client.host if request.client else "unknown"
        key = f"user:{user_id}" if user_id else f"ip:{client_ip}"

        # Clean old entries and check limit
        now = time.time()
        window = 60  # 1 minute window
        limit = self.settings.rate_limit_per_minute

        # Remove entries outside the window
        self.requests[key] = [
            t for t in self.requests[key] if now - t < window
        ]

        if len(self.requests[key]) >= limit:
            retry_after = int(window - (now - self.requests[key][0]))
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please try again later.",
                    "retry_after": retry_after,
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                },
            )

        self.requests[key].append(now)

        response = await call_next(request)

        # Add rate limit headers
        remaining = limit - len(self.requests[key])
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)

        return response