import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { hashPhone } from '@/lib/anti-abuse';

// In-memory OTP store (use Redis in production)
const otpStore = new Map<string, { code: string; expires: number }>();

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phone, businessId, action, otp } = body;

    if (!phone || !businessId || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    if (action === 'send') {
      // ─── Check if phone hash already exists (prevent duplicate signups) ───
      const phoneHash = await hashPhone(phone);

      const { data: existing } = await supabase
        .from('businesses')
        .select('id')
        .eq('phone_number_hash', phoneHash)
        .neq('id', businessId)
        .single();

      if (existing) {
        return NextResponse.json(
          { error: 'This phone number is already associated with another account' },
          { status: 409 }
        );
      }

      // ─── Generate and "send" OTP (Mock for MVP) ───
      const code = generateOtp();
      otpStore.set(`${businessId}:${phone}`, {
        code,
        expires: Date.now() + 10 * 60 * 1000, // 10 minutes
      });

      // In production: Twilio SMS
      // await twilioClient.messages.create({
      //   body: `Your Q-Flow verification code is: ${code}`,
      //   from: process.env.TWILIO_PHONE_NUMBER,
      //   to: phone,
      // });

      console.log(`[MOCK SMS] OTP for ${phone}: ${code}`);

      return NextResponse.json({
        success: true,
        message: 'Verification code sent',
        // DEV ONLY: Return OTP in development
        ...(process.env.NODE_ENV === 'development' && { devOtp: code }),
      });
    }

    if (action === 'verify') {
      if (!otp) {
        return NextResponse.json({ error: 'OTP is required' }, { status: 400 });
      }

      const stored = otpStore.get(`${businessId}:${phone}`);

      if (!stored) {
        return NextResponse.json({ error: 'No verification pending. Request a new code.' }, { status: 400 });
      }

      if (Date.now() > stored.expires) {
        otpStore.delete(`${businessId}:${phone}`);
        return NextResponse.json({ error: 'Code expired. Request a new one.' }, { status: 400 });
      }

      if (stored.code !== otp) {
        return NextResponse.json({ error: 'Invalid code' }, { status: 400 });
      }

      // ─── Success: Update business ───
      const phoneHash = await hashPhone(phone);

      const { error: updateError } = await supabase
        .from('businesses')
        .update({
          phone_number_hash: phoneHash,
          phone_verified: true,
        })
        .eq('id', businessId);

      if (updateError) {
        return NextResponse.json({ error: 'Failed to verify phone' }, { status: 500 });
      }

      otpStore.delete(`${businessId}:${phone}`);

      return NextResponse.json({ success: true, verified: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('Phone verification error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
