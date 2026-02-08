import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { isAdmin } from '@/lib/constants';
import { nanoid } from 'nanoid';

const QR_PREFIX = 'qf-';

// GET: List inventory (admin) or business-linked stands
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get('businessId');
  const statusFilter = searchParams.get('status');

  const supabase = createServiceRoleClient();

  if (businessId) {
    // Business owner: see their linked stands
    const { data, error } = await supabase
      .from('qr_inventory')
      .select('*')
      .eq('linked_business_id', businessId)
      .order('assigned_at', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ inventory: data });
  }

  // Admin: see all
  let query = supabase.from('qr_inventory').select('*, business:businesses(id, name, slug)');

  if (statusFilter) {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ inventory: data });
}

// POST: Create new QR inventory batch (admin only)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { count, batchId, userId } = body;

    if (!userId || !isAdmin(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (!count || !batchId || count < 1 || count > 500) {
      return NextResponse.json(
        { error: 'Provide count (1-500) and batchId' },
        { status: 400 }
      );
    }

    const supabase = createServiceRoleClient();

    const items = Array.from({ length: count }, () => ({
      short_code: `${QR_PREFIX}${nanoid(7)}`,
      status: 'unclaimed' as const,
      batch_id: batchId,
    }));

    const { data, error } = await supabase
      .from('qr_inventory')
      .insert(items)
      .select();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ created: data?.length, inventory: data }, { status: 201 });
  } catch (err) {
    console.error('Inventory creation error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH: Assign/unassign/disable a QR stand (admin)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { shortCode, action, businessId, userId } = body;

    if (!shortCode || !action || !userId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!isAdmin(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const supabase = createServiceRoleClient();

    if (action === 'assign') {
      if (!businessId) {
        return NextResponse.json({ error: 'businessId required for assignment' }, { status: 400 });
      }

      const { data, error } = await supabase
        .from('qr_inventory')
        .update({
          linked_business_id: businessId,
          status: 'active',
          assigned_by: userId,
          assigned_at: new Date().toISOString(),
        })
        .eq('short_code', shortCode)
        .eq('status', 'unclaimed')
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: 'Stand not found or already assigned' },
          { status: 404 }
        );
      }

      // Audit
      await supabase.from('audit_logs').insert({
        event_type: 'inventory_assign',
        actor_id: userId,
        business_id: businessId,
        metadata: { short_code: shortCode, action: 'assign' },
      });

      return NextResponse.json({ inventory: data });
    }

    if (action === 'disable') {
      const { data, error } = await supabase
        .from('qr_inventory')
        .update({ status: 'disabled' })
        .eq('short_code', shortCode)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ inventory: data });
    }

    if (action === 'unassign') {
      const { data, error } = await supabase
        .from('qr_inventory')
        .update({
          linked_business_id: null,
          status: 'unclaimed',
          assigned_by: null,
          assigned_at: null,
        })
        .eq('short_code', shortCode)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ inventory: data });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('Inventory update error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
