import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// GET /api/admin/audit-logs — List audit logs with filtering
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
  const action = searchParams.get('action');
  const resourceType = searchParams.get('resource_type');
  const userId = searchParams.get('user_id');
  const from = searchParams.get('from');
  const to = searchParams.get('to');

  const offset = (page - 1) * limit;

  let query = supabase
    .from('audit_logs')
    .select('*, profiles(email)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (action) query = query.eq('action', action);
  if (resourceType) query = query.eq('resource_type', resourceType);
  if (userId) query = query.eq('user_id', userId);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data, error, count } = await query;

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch audit logs' }, { status: 500 });
  }

  return NextResponse.json({
    logs: data,
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  });
}