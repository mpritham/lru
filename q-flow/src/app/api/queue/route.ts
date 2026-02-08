import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { getClientIp } from '@/lib/anti-abuse';
import { FREE_TIER_LIMIT } from '@/lib/constants';

// GET: Fetch queue entries for a business
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get('businessId');
  const status = searchParams.get('status');

  if (!businessId) {
    return NextResponse.json({ error: 'businessId required' }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  let query = supabase
    .from('queues')
    .select('*')
    .eq('business_id', businessId)
    .order('joined_at', { ascending: true });

  if (status) {
    query = query.eq('status', status);
  } else {
    query = query.in('status', ['waiting', 'serving']);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ entries: data });
}

// POST: Join queue
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { businessId, customerToken, partySize, customerName } = body;

    if (!businessId || !customerToken) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const ip = getClientIp(request.headers);

    // ─── Check shadow ban ───
    const { data: banned } = await supabase
      .from('shadow_bans')
      .select('id')
      .eq('ip_address', ip)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (banned) {
      // Shadow ban: pretend queue is full instead of revealing the ban
      return NextResponse.json({ error: 'Queue is currently full. Please try again later.' }, { status: 503 });
    }

    // ─── Check business exists and is active ───
    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .select('id, subscription_status, total_customers_served, phone_verified, slug')
      .eq('id', businessId)
      .single();

    if (bizError || !business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    if (business.subscription_status === 'banned') {
      return NextResponse.json({ error: 'This business is not available' }, { status: 403 });
    }

    // ─── Soft Lock: Check free tier limit ───
    if (
      business.subscription_status === 'free' &&
      business.total_customers_served >= FREE_TIER_LIMIT
    ) {
      return NextResponse.json(
        { error: 'Queue Full / Paused', code: 'LIMIT_REACHED' },
        { status: 503 }
      );
    }

    // ─── Check duplicate entry ───
    const { data: existing } = await supabase
      .from('queues')
      .select('id, ticket_number, status')
      .eq('business_id', businessId)
      .eq('customer_token', customerToken)
      .in('status', ['waiting', 'serving'])
      .single();

    if (existing) {
      return NextResponse.json({
        entry: existing,
        message: 'You are already in this queue',
      });
    }

    // ─── Generate ticket number ───
    const { count } = await supabase
      .from('queues')
      .select('*', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .gte('joined_at', new Date().toISOString().split('T')[0]);

    const seq = (count || 0) + 1;
    const prefix = String.fromCharCode(65 + (Math.floor(seq / 100) % 26));
    const ticketNumber = `${prefix}-${String(seq % 100).padStart(2, '0')}`;

    // ─── Insert queue entry ───
    const { data: entry, error: insertError } = await supabase
      .from('queues')
      .insert({
        business_id: businessId,
        customer_token: customerToken,
        ticket_number: ticketNumber,
        status: 'waiting',
        party_size: partySize || 1,
        customer_name: customerName || null,
        joined_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        // Unique constraint violation — already in queue
        return NextResponse.json({ error: 'You are already in this queue' }, { status: 409 });
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // ─── Audit ───
    await supabase.from('audit_logs').insert({
      event_type: 'queue_join',
      business_id: businessId,
      ip_address: ip,
      user_agent: request.headers.get('user-agent'),
      metadata: { ticket_number: ticketNumber, party_size: partySize },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    console.error('Queue join error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH: Update queue entry status (business owner action)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { entryId, status, businessId } = body;

    if (!entryId || !status || !businessId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const validStatuses = ['waiting', 'serving', 'completed', 'no_show', 'skipped'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    const updateData: Record<string, unknown> = { status };
    if (status === 'serving') updateData.called_at = new Date().toISOString();
    if (status === 'completed' || status === 'no_show' || status === 'skipped') {
      updateData.completed_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('queues')
      .update(updateData)
      .eq('id', entryId)
      .eq('business_id', businessId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // ─── If no-show, check for shadow ban trigger ───
    if (status === 'no_show') {
      const ip = getClientIp(request.headers);
      await supabase.from('audit_logs').insert({
        event_type: 'no_show',
        business_id: businessId,
        ip_address: ip,
        metadata: { entry_id: entryId },
      });
    }

    return NextResponse.json({ entry: data });
  } catch (err) {
    console.error('Queue update error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
