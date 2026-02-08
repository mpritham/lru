'use client';

import { useEffect, useState } from 'react';
import { QrCode, Shield, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { QrInventory } from '@/types/database';

interface InventoryTabProps {
  businessId: string;
}

export function InventoryTab({ businessId }: InventoryTabProps) {
  const [inventory, setInventory] = useState<QrInventory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInventory = async () => {
      const res = await fetch(`/api/inventory?businessId=${businessId}`);
      const data = await res.json();
      setInventory(data.inventory || []);
      setLoading(false);
    };
    fetchInventory();
  }, [businessId]);

  const handleDeactivate = async (shortCode: string) => {
    // Business owner requests deactivation — in production this would
    // send a request to admin. For now, mock the action.
    const confirmed = window.confirm(
      'Deactivate this stand? This will prevent customers from scanning it. Contact support to reactivate.'
    );
    if (!confirmed) return;

    // Note: In production, this would be an admin-only action.
    // Business owners would submit a deactivation request.
    setInventory((prev) =>
      prev.map((item) =>
        item.short_code === shortCode ? { ...item, status: 'disabled' as const } : item
      )
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    );
  }

  if (inventory.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-zinc-200 p-12 text-center">
        <QrCode className="mx-auto h-10 w-10 text-zinc-300" />
        <h3 className="mt-3 font-medium text-zinc-900">No QR Stands Linked</h3>
        <p className="mt-1 text-sm text-zinc-500">
          Contact your Q-Flow representative to get QR stands assigned to your business.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {inventory.map((item) => (
        <Card key={item.short_code} className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100">
              <QrCode className="h-5 w-5 text-zinc-600" />
            </div>
            <div>
              <p className="font-mono text-sm font-semibold text-zinc-900">{item.short_code}</p>
              <p className="text-xs text-zinc-500">Batch: {item.batch_id}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={item.status === 'active' ? 'success' : 'destructive'}>
              {item.status}
            </Badge>
            {item.status === 'active' && (
              <>
                <a
                  href={`/s/${item.short_code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-400 hover:text-zinc-900"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDeactivate(item.short_code)}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                >
                  <Shield className="h-3 w-3 mr-1" />
                  Report Stolen
                </Button>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
