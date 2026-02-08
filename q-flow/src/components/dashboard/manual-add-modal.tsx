'use client';

import { useState } from 'react';
import { Modal, ModalTitle, ModalDescription } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ManualAddModalProps {
  open: boolean;
  onClose: () => void;
  businessId: string;
}

export function ManualAddModal({ open, onClose, businessId }: ManualAddModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', partySize: '1' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          customerToken: `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          partySize: parseInt(form.partySize) || 1,
          customerName: form.name || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error);
        return;
      }

      setForm({ name: '', partySize: '1' });
      onClose();
    } catch {
      setError('Failed to add to queue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <ModalTitle>Add to Queue</ModalTitle>
      <ModalDescription>Manually add a walk-in customer to the queue.</ModalDescription>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Customer Name (optional)
          </label>
          <Input
            placeholder="John D."
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Party Size
          </label>
          <Input
            type="number"
            min={1}
            max={20}
            value={form.partySize}
            onChange={(e) => setForm({ ...form, partySize: e.target.value })}
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" loading={loading} className="flex-1">
            Add to Queue
          </Button>
        </div>
      </form>
    </Modal>
  );
}
