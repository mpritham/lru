import { NextRequest, NextResponse } from 'next/server';
import { getStripe, STRIPE_PRO_PRICE_ID } from '@/lib/stripe';
import { createServiceRoleClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { businessId, userId } = body;

    if (!businessId || !userId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    // Verify ownership
    const { data: business, error } = await supabase
      .from('businesses')
      .select('id, name, owner_email, stripe_customer_id')
      .eq('id', businessId)
      .eq('owner_id', userId)
      .single();

    if (error || !business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // Get or create Stripe customer
    let customerId = business.stripe_customer_id;

    if (!customerId) {
      const customer = await getStripe().customers.create({
        email: business.owner_email,
        metadata: { business_id: businessId, business_name: business.name },
      });
      customerId = customer.id;

      await supabase
        .from('businesses')
        .update({ stripe_customer_id: customerId })
        .eq('id', businessId);
    }

    // Create checkout session
    const session = await getStripe().checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: STRIPE_PRO_PRICE_ID, quantity: 1 }],
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?upgraded=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?cancelled=true`,
      metadata: { business_id: businessId },
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('Stripe checkout error:', err);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
