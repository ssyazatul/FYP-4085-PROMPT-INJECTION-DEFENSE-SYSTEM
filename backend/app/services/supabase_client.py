# app/services/supabase_client.py
# Security Measure #26: Service role key used ONLY server-side
from supabase import create_client, Client
from app.config import get_settings

_client: Client | None = None


def init_supabase() -> Client:
    """Initialize the Supabase client with the service role key."""
    global _client
    settings = get_settings()
    _client = create_client(
        settings.supabase_url,
        settings.supabase_service_role_key,  # Service role — bypasses RLS
    )
    return _client


def get_supabase() -> Client:
    """Get the initialized Supabase client."""
    if _client is None:
        return init_supabase()
    return _client