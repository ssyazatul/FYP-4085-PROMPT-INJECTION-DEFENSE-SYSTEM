import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-guard';

// PUT /api/admin/prompt-rules/[id] — Update a prompt rule
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { id } = await params;
  const body = await request.json();
  const { rule_name, rule_type, rule_content, description, priority, is_active } = body;

  const updateData: Record<string, unknown> = {};
  if (rule_name !== undefined) updateData.rule_name = rule_name;
  if (rule_type !== undefined) updateData.rule_type = rule_type;
  if (rule_content !== undefined) updateData.rule_content = rule_content;
  if (description !== undefined) updateData.description = description;
  if (priority !== undefined) updateData.priority = priority;
  if (is_active !== undefined) updateData.is_active = is_active;

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('prompt_rules')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: 'Failed to update prompt rule' }, { status: 500 });
  }

  return NextResponse.json({ rule: data });
}

// DELETE /api/admin/prompt-rules/[id] — Delete a prompt rule
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdmin();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { id } = await params;

  const { error } = await supabase
    .from('prompt_rules')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: 'Failed to delete prompt rule' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}