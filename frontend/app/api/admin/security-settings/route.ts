import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// GET /api/admin/security-settings — List all settings (optionally filtered by category)
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');

  let query = supabase
    .from('security_settings')
    .select('*')
    .order('category');

  if (category) query = query.eq('category', category);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}

// PUT /api/admin/security-settings — Update a setting by key
export async function PUT(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { user, supabase } = auth;

  const body = await request.json();
  const { setting_key, setting_value } = body;

  if (!setting_key || setting_value === undefined) {
    return NextResponse.json(
      { error: 'setting_key and setting_value are required' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('security_settings')
    .update({
      setting_value,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq('setting_key', setting_key)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: 'Failed to update setting' }, { status: 500 });
  }

  // Log admin action to security_events
  await supabase.from('security_events').insert({
    event_type: 'admin_action',
    severity: 'info',
    user_id: user.id,
    details: { action: 'update_security_setting', setting_key, new_value: setting_value },
  });

  return NextResponse.json({ setting: data });
}