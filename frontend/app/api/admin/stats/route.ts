import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin-guard";

// GET /api/admin/stats — Security overview statistics (real data only)
export async function GET() {
  const auth = await verifyAdmin();
  if ("error" in auth) return auth.error;
  const { supabase } = auth;

  const now = new Date();
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  // Fetch all counts in parallel — each wrapped so one failure doesn't break others
  const [
    activeRulesCount,
    eventsLast24hCount,
    criticalLast24hCount,
    recentActivity,
  ] = await Promise.all([
    // Active prompt rules
    supabase
      .from("prompt_rules")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true)
      .then((r) => r.count ?? 0)
      .catch(() => 0),

    // All security events in last 24h
    supabase
      .from("security_events")
      .select("*", { count: "exact", head: true })
      .gte("created_at", last24h)
      .then((r) => r.count ?? 0)
      .catch(() => 0),

    // Critical security events in last 24h
    supabase
      .from("security_events")
      .select("*", { count: "exact", head: true })
      .eq("severity", "critical")
      .gte("created_at", last24h)
      .then((r) => r.count ?? 0)
      .catch(() => 0),

    // Last 15 security events (for activity feed)
    supabase
      .from("security_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15)
      .then((r) => r.data ?? [])
      .catch(() => []),
  ]);

  return NextResponse.json({
    activePromptRules: activeRulesCount,
    eventsLast24h: eventsLast24hCount,
    criticalLast24h: criticalLast24hCount,
    recentActivity,
  });
}