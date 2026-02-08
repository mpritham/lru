import { NextRequest, NextResponse } from 'next/server';
import { getStripe } from '@/lib/stripe';
import { createServiceRoleClient } from '@/lib/supabase/server';
import type Stripe from 'stripe';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature')!;

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const businessId = session.metadata?.business_id;

      if (businessId) {
        await supabase
          .from('businesses')
          .update({
            subscription_status: 'pro',
            stripe_subscription_id: session.subscription as string,
          })
          .eq('id', businessId);
      }
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      const { data: business } = await supabase
        .from('businesses')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single();

      if (business) {
        const status = subscription.status === 'active' ? 'pro' : 'past_due';
        await supabase
          .from('businesses')
          .update({ subscription_status: status })
          .eq('id', business.id);
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      const { data: business } = await supabase
        .from('businesses')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single();

      if (business) {
        await supabase
          .from('businesses')
          .update({
            subscription_status: 'free',
            stripe_subscription_id: null,
          })
          .eq('id', business.id);
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
