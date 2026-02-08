'use client';

import { useState } from 'react';
import { Modal, ModalTitle, ModalDescription } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface PhoneVerifyModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  businessId: string;
}

export function PhoneVerifyModal({ open, onClose, onVerified, businessId }: PhoneVerifyModalProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, businessId, action: 'send' }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }

      setStep('otp');
    } catch {
      setError('Failed to send code. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, businessId, otp, action: 'verify' }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }

      onVerified();
      onClose();
    } catch {
      setError('Verification failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} closable={false}>
      <ModalTitle>Verify Your Phone Number</ModalTitle>
      <ModalDescription>
        Phone verification is required to create queues and link QR stands.
        This helps us prevent abuse.
      </ModalDescription>

      {step === 'phone' ? (
        <form onSubmit={handleSendOtp} className="mt-4 space-y-4">
          <Input
            type="tel"
            placeholder="+1 (555) 123-4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" loading={loading}>
            Send Verification Code
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
          <p className="text-sm text-zinc-600">
            Enter the 6-digit code sent to {phone}
          </p>
          <Input
            type="text"
            placeholder="123456"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            maxLength={6}
            className="text-center text-2xl tracking-[0.5em] font-mono"
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" loading={loading}>
            Verify
          </Button>
          <button
            type="button"
            onClick={() => { setStep('phone'); setError(''); }}
            className="w-full text-sm text-zinc-500 hover:text-zinc-900"
          >
            Use a different number
          </button>
        </form>
      )}
    </Modal>
  );
}
