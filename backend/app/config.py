# app/config.py
# Centralized configuration — all secrets from environment variables (Security Measure #16, #28)
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # --- Supabase ---
    supabase_url: str
    supabase_service_role_key: str
    # Note: JWT verification is handled by the Next.js BFF via supabase.auth.getUser()
    # The FastAPI backend trusts requests via HMAC signature, not JWT decoding

    # --- Anthropic ---
    anthropic_api_key: str

    # --- Internal Communication ---
    fastapi_internal_secret: str

    # --- Server ---
    host: str = "0.0.0.0"
    port: int = 8000
    environment: str = "development"

    # --- Rate Limiting ---
    rate_limit_per_minute: int = 30

    # --- CORS ---
    allowed_origins: str = "http://localhost:3000"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()