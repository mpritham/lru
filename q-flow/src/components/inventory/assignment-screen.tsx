'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { QrCode, Building2, CheckCircle2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Props {
  shortCode: string;
  businesses: Array<{ id: string; name: string; slug: string }>;
  userId: string;
}

export function AssignmentScreen({ shortCode, businesses, userId }: Props) {
  const router = useRouter();
  const [selectedBusiness, setSelectedBusiness] = useState('');
  const [loading, setLoading] = useState(false);
  const [assigned, setAssigned] = useState(false);
  const [error, setError] = useState('');

  const handleAssign = async () => {
    if (!selectedBusiness) return;
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shortCode,
          action: 'assign',
          businessId: selectedBusiness,
          userId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }

      setAssigned(true);

      // Redirect to the queue after a brief success animation
      const biz = businesses.find((b) => b.id === selectedBusiness);
      if (biz) {
        setTimeout(() => router.push(`/q/${biz.slug}`), 2000);
      }
    } catch {
      setError('Failed to assign. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (assigned) {
    const biz = businesses.find((b) => b.id === selectedBusiness);
    return (
      <div className="flex min-h-screen items-center justify-center bg-emerald-50 p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.1 }}
            className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100"
          >
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
          </motion.div>
          <h1 className="text-2xl font-semibold text-zinc-900">Stand Assigned!</h1>
          <p className="mt-2 text-zinc-600">
            <span className="font-mono font-semibold">{shortCode}</span> is now linked to{' '}
            <span className="font-semibold">{biz?.name}</span>
          </p>
          <p className="mt-4 text-sm text-zinc-400 flex items-center justify-center gap-1">
            Redirecting to queue <ArrowRight className="h-3 w-3" />
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-zinc-900">
            <QrCode className="h-7 w-7 text-white" />
          </div>
          <CardTitle className="text-xl">Assign QR Stand</CardTitle>
          <CardDescription>
            Admin: Link this unclaimed stand to a business
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-zinc-50 p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">Stand Code</p>
            <p className="mt-1 font-mono text-2xl font-bold text-zinc-900">{shortCode}</p>
            <Badge variant="warning" className="mt-2">Unclaimed</Badge>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              <Building2 className="mr-1 inline h-4 w-4" />
              Select Business
            </label>
            <Select
              value={selectedBusiness}
              onChange={(e) => setSelectedBusiness(e.target.value)}
            >
              <option value="">Choose a business...</option>
              {businesses.map((biz) => (
                <option key={biz.id} value={biz.id}>
                  {biz.name} ({biz.slug})
                </option>
              ))}
            </Select>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3">{error}</p>
          )}

          <Button
            onClick={handleAssign}
            disabled={!selectedBusiness}
            loading={loading}
            className="w-full"
            size="lg"
          >
            Assign to Business
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
