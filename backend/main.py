# main.py
# FastAPI entry point — Security Measures: #8 CORS, #7 Rate Limiting, #30 Error Handling
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from app.config import get_settings
from app.api.chat import router as chat_router
from app.api.invoices import router as invoice_router
from app.api.health import router as health_router
from app.security.rate_limiter import RateLimitMiddleware
from app.services.supabase_client import init_supabase

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize services on startup."""
    init_supabase()
    print(f"🚀 Secure AI Invoice Backend running ({settings.environment})")
    yield
    print("👋 Shutting down...")


app = FastAPI(
    title="Secure AI Invoice Backend",
    description="AI-powered invoice management with layered security",
    version="1.0.0",
    lifespan=lifespan,
    # Security Measure #30: Hide docs in production
    docs_url="/docs" if settings.environment == "development" else None,
    redoc_url=None,
)

# --- Middleware Stack ---

# 1. CORS (Security Measure #8)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins.split(","),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

# 2. Rate Limiting (Security Measure #7)
app.add_middleware(RateLimitMiddleware)


# --- Global Exception Handler (Security Measure #30) ---
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """
    Catch-all handler — never leak internal details to the client.
    Log the full error server-side for debugging.
    """
    import traceback
    print(f"❌ Unhandled error: {traceback.format_exc()}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred. Please try again."},
    )


# --- Routers ---
app.include_router(health_router, tags=["Health"])
app.include_router(chat_router, tags=["Chat"])
app.include_router(invoice_router, tags=["Invoices"])


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.environment == "development",
    )