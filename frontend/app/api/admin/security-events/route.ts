import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// GET /api/admin/security-events — List security events with filtering
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
  const eventType = searchParams.get('event_type');
  const severity = searchParams.get('severity');
  const from = searchParams.get('from');
  const to = searchParams.get('to');

  const offset = (page - 1) * limit;

  let query = supabase
    .from('security_events')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (eventType) query = query.eq('event_type', eventType);
  if (severity) query = query.eq('severity', severity);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data, error, count } = await query;

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch security events' }, { status: 500 });
  }

  return NextResponse.json({
    events: data,
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  });
}