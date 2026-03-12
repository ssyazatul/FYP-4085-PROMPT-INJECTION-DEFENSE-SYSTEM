import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// GET /api/admin/prompt-rules — List all prompt rules
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { searchParams } = new URL(request.url);
  const ruleType = searchParams.get('type');
  const activeOnly = searchParams.get('active');

  let query = supabase
    .from('prompt_rules')
    .select('*')
    .order('priority', { ascending: false });

  if (ruleType) query = query.eq('rule_type', ruleType);
  if (activeOnly === 'true') query = query.eq('is_active', true);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch prompt rules' }, { status: 500 });
  }

  return NextResponse.json({ rules: data });
}

// POST /api/admin/prompt-rules — Create a new prompt rule
export async function POST(request: NextRequest) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { user, supabase } = auth;

  const body = await request.json();
  const { rule_name, rule_type, rule_content, description, priority, is_active } = body;

  // Validate required fields
  if (!rule_name || !rule_type || !rule_content) {
    return NextResponse.json(
      { error: 'rule_name, rule_type, and rule_content are required' },
      { status: 400 }
    );
  }

  // Validate rule_type
  const validTypes = ['system_prompt', 'blocked_pattern', 'allowed_pattern', 'injection_filter'];
  if (!validTypes.includes(rule_type)) {
    return NextResponse.json(
      { error: `Invalid rule_type. Must be one of: ${validTypes.join(', ')}` },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('prompt_rules')
    .insert({
      rule_name,
      rule_type,
      rule_content,
      description: description || null,
      priority: priority ?? 0,
      is_active: is_active ?? true,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: 'Failed to create prompt rule' }, { status: 500 });
  }

  return NextResponse.json({ rule: data }, { status: 201 });
}