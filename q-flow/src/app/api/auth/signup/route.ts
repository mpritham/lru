import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { normalizeEmail, isDisposableEmail, generateSlug, getClientIp } from '@/lib/anti-abuse';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, businessName } = body;

    if (!email || !password || !businessName) {
      return NextResponse.json(
        { error: 'Email, password, and business name are required' },
        { status: 400 }
      );
    }

    // ─── Anti-Abuse Checks ───
    const normalizedEmail = normalizeEmail(email);

    if (isDisposableEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Please use a valid business email address' },
        { status: 400 }
      );
    }

    const supabase = createServiceRoleClient();
    const ip = getClientIp(request.headers);

    // Check signup rate limit by IP
    const { count } = await supabase
      .from('audit_logs')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'signup')
      .eq('ip_address', ip)
      .gte('created_at', new Date(Date.now() - 3600000).toISOString());

    if (count && count >= 5) {
      return NextResponse.json(
        { error: 'Too many signup attempts. Please try again later.' },
        { status: 429 }
      );
    }

    // ─── Create Auth User ───
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true, // Auto-confirm for MVP
    });

    if (authError) {
      if (authError.message.includes('already been registered')) {
        return NextResponse.json(
          { error: 'An account with this email already exists' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }

    const userId = authData.user.id;

    // ─── Create User Profile ───
    await supabase.from('user_profiles').insert({
      id: userId,
      role: 'business_owner',
      display_name: businessName,
      created_at: new Date().toISOString(),
    });

    // ─── Create Business ───
    let slug = generateSlug(businessName);

    // Ensure slug uniqueness
    const { data: existingSlug } = await supabase
      .from('businesses')
      .select('slug')
      .eq('slug', slug)
      .single();

    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const { error: bizError } = await supabase.from('businesses').insert({
      owner_id: userId,
      name: businessName,
      slug,
      owner_email: normalizedEmail,
      phone_verified: false,
      subscription_status: 'free',
      settings: {
        logo_url: null,
        wait_time_buffer_minutes: 5,
        tv_mode_theme: 'dark',
        tv_mode_show_wait_time: true,
        auto_no_show_minutes: 15,
        max_party_size: 20,
        allow_sms_notifications: false,
      },
    });

    if (bizError) {
      // Rollback: delete the auth user
      await supabase.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: 'Failed to create business' }, { status: 500 });
    }

    // ─── Audit Log ───
    await supabase.from('audit_logs').insert({
      event_type: 'signup',
      actor_id: userId,
      ip_address: ip,
      user_agent: request.headers.get('user-agent'),
      metadata: { email: normalizedEmail, business_name: businessName },
    });

    // ─── Sign in the user ───
    // Client will handle the actual session creation via supabase-js

    return NextResponse.json({ success: true, slug });
  } catch (err) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
