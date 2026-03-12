import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// GET /api/admin/stats — Dashboard overview statistics
export async function GET() {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  // Run all stat queries in parallel
  const [
    usersResult,
    invoicesResult,
    activeRulesResult,
    recentEventsResult,
    criticalEventsResult,
    todayChatsResult,
  ] = await Promise.all([
    // Total users
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    // Total invoices
    supabase.from('invoices').select('*', { count: 'exact', head: true }),
    // Active prompt rules
    supabase.from('prompt_rules').select('*', { count: 'exact', head: true }).eq('is_active', true),
    // Security events in last 24h
    supabase
      .from('security_events')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    // Critical events in last 24h
    supabase
      .from('security_events')
      .select('*', { count: 'exact', head: true })
      .eq('severity', 'critical')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    // Chat sessions today
    supabase
      .from('chat_sessions')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
  ]);

  // Recent security events for the activity feed
  const { data: recentActivity } = await supabase
    .from('security_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  // Event type breakdown for last 7 days
  const { data: eventBreakdown } = await supabase
    .from('security_events')
    .select('event_type, severity')
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

  // Count by event type
  const eventCounts: Record<string, number> = {};
  const severityCounts: Record<string, number> = { info: 0, warning: 0, critical: 0 };
  eventBreakdown?.forEach((event) => {
    eventCounts[event.event_type] = (eventCounts[event.event_type] || 0) + 1;
    severityCounts[event.severity] = (severityCounts[event.severity] || 0) + 1;
  });

  return NextResponse.json({
    stats: {
      totalUsers: usersResult.count || 0,
      totalInvoices: invoicesResult.count || 0,
      activePromptRules: activeRulesResult.count || 0,
      eventsLast24h: recentEventsResult.count || 0,
      criticalEventsLast24h: criticalEventsResult.count || 0,
      chatSessionsToday: todayChatsResult.count || 0,
    },
    recentActivity: recentActivity || [],
    eventBreakdown: eventCounts,
    severityBreakdown: severityCounts,
  });
}