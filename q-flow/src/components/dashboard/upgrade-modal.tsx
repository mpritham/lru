'use client';

import { useState } from 'react';
import { Modal, ModalTitle, ModalDescription } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Zap, Check } from 'lucide-react';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  businessId: string;
  userId: string;
}

const PRO_FEATURES = [
  'Unlimited customers served',
  'SMS notifications to customers',
  'Advanced analytics dashboard',
  'Custom branding & logo',
  'Priority support',
  'Multiple staff accounts',
];

export function UpgradeModal({ open, onClose, businessId, userId }: UpgradeModalProps) {
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, userId }),
      });

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} closable={false}>
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
          <Zap className="h-7 w-7 text-amber-600" />
        </div>
        <ModalTitle>Upgrade to Pro</ModalTitle>
        <ModalDescription>
          You&apos;ve served 50 customers on the free plan. Upgrade to continue.
        </ModalDescription>
      </div>

      <div className="mt-6 rounded-xl bg-zinc-50 p-4">
        <div className="text-center">
          <span className="text-3xl font-bold text-zinc-900">$49</span>
          <span className="text-zinc-500">/month</span>
        </div>
        <ul className="mt-4 space-y-2">
          {PRO_FEATURES.map((feature) => (
            <li key={feature} className="flex items-center gap-2 text-sm text-zinc-700">
              <Check className="h-4 w-4 shrink-0 text-emerald-500" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <Button
        onClick={handleUpgrade}
        loading={loading}
        className="mt-4 w-full"
        size="lg"
      >
        Upgrade Now
      </Button>
    </Modal>
  );
}
