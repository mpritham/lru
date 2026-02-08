'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatWaitTime, getPositionText, generateCustomerToken } from '@/lib/utils';
import { Users, Clock, Minus, Plus, Ticket } from 'lucide-react';
import type { Business, QueueEntry } from '@/types/database';

type ViewState = 'join' | 'waiting' | 'serving' | 'done' | 'error' | 'paused';

export default function CustomerQueuePage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();

  const [business, setBusiness] = useState<Business | null>(null);
  const [myEntry, setMyEntry] = useState<QueueEntry | null>(null);
  const [position, setPosition] = useState(0);
  const [totalWaiting, setTotalWaiting] = useState(0);
  const [view, setView] = useState<ViewState>('join');
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [customerName, setCustomerName] = useState('');

  // Wake lock while waiting
  useWakeLock(view === 'waiting' || view === 'serving');

  // Load business and check existing queue entry
  useEffect(() => {
    const loadBusiness = async () => {
      const { data: biz } = await supabase
        .from('businesses')
        .select('*')
        .eq('slug', slug)
        .single();

      if (!biz) {
        setView('error');
        setLoading(false);
        return;
      }

      setBusiness(biz);

      // Check for existing entry via cookie/token
      const token = generateCustomerToken();
      if (token) {
        const { data: existing } = await supabase
          .from('queues')
          .select('*')
          .eq('business_id', biz.id)
          .eq('customer_token', token)
          .in('status', ['waiting', 'serving'])
          .single();

        if (existing) {
          setMyEntry(existing);
          setView(existing.status === 'serving' ? 'serving' : 'waiting');
        }
      }

      // Get queue stats
      const { count } = await supabase
        .from('queues')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', biz.id)
        .eq('status', 'waiting');

      setTotalWaiting(count || 0);
      setLoading(false);
    };

    loadBusiness();
  }, [slug, supabase]);

  // Calculate position
  const updatePosition = useCallback(async () => {
    if (!myEntry || !business) return;

    const { data: ahead } = await supabase
      .from('queues')
      .select('id')
      .eq('business_id', business.id)
      .eq('status', 'waiting')
      .lt('joined_at', myEntry.joined_at);

    setPosition(ahead?.length || 0);
  }, [myEntry, business, supabase]);

  useEffect(() => {
    if (view === 'waiting') {
      updatePosition();
      const interval = setInterval(updatePosition, 10000);
      return () => clearInterval(interval);
    }
  }, [view, updatePosition]);

  // Realtime updates for my entry
  useEffect(() => {
    if (!myEntry || !business) return;

    const channel = supabase
      .channel(`my-queue:${myEntry.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'queues',
          filter: `id=eq.${myEntry.id}`,
        },
        (payload) => {
          const updated = payload.new as QueueEntry;
          setMyEntry(updated);

          if (updated.status === 'serving') {
            setView('serving');
            // Vibrate pattern
            if ('vibrate' in navigator) {
              navigator.vibrate([200, 100, 200, 100, 400]);
            }
          } else if (['completed', 'no_show', 'skipped'].includes(updated.status)) {
            setView('done');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myEntry?.id, business, supabase]);

  const handleJoin = async () => {
    if (!business) return;
    setJoining(true);
    setError('');

    try {
      const token = generateCustomerToken();
      const res = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          customerToken: token,
          partySize,
          customerName: customerName || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.code === 'LIMIT_REACHED') {
          setView('paused');
        } else {
          setError(data.error || data.message);
        }
        return;
      }

      setMyEntry(data.entry);
      setView('waiting');
    } catch {
      setError('Failed to join queue. Please try again.');
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    );
  }

  if (view === 'error') {
    return (
      <PageWrapper>
        <div className="text-center">
          <h1 className="text-xl font-semibold text-zinc-900">Queue Not Found</h1>
          <p className="mt-2 text-zinc-500">This business queue doesn&apos;t exist.</p>
        </div>
      </PageWrapper>
    );
  }

  if (view === 'paused') {
    return (
      <PageWrapper>
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
            <Clock className="h-8 w-8 text-amber-600" />
          </div>
          <h1 className="text-xl font-semibold text-zinc-900">Queue Full / Paused</h1>
          <p className="mt-2 text-zinc-500">
            This queue is temporarily paused. Please check back later.
          </p>
        </div>
        <ViralFooter />
      </PageWrapper>
    );
  }

  // ─── SERVING VIEW: Green summon screen ───
  if (view === 'serving' && myEntry) {
    return (
      <PageWrapper className="bg-emerald-500">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center text-white"
        >
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
          >
            <Ticket className="mx-auto h-16 w-16" />
          </motion.div>
          <h1 className="mt-4 text-3xl font-bold">It&apos;s Your Turn!</h1>
          <p className="mt-2 text-emerald-100 text-lg">
            Please proceed to the counter
          </p>
          <div className="mt-6 inline-flex items-center justify-center rounded-2xl bg-white/20 backdrop-blur px-8 py-4">
            <span className="font-mono text-4xl font-bold">{myEntry.ticket_number}</span>
          </div>
          <p className="mt-6 text-emerald-200 text-sm">{business?.name}</p>
        </motion.div>
      </PageWrapper>
    );
  }

  // ─── DONE VIEW ───
  if (view === 'done') {
    return (
      <PageWrapper>
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
            <svg className="h-8 w-8 text-zinc-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-zinc-900">Thank You!</h1>
          <p className="mt-2 text-zinc-500">
            Your visit to {business?.name} is complete.
          </p>
        </div>
        <ViralFooter />
      </PageWrapper>
    );
  }

  // ─── WAITING VIEW ───
  if (view === 'waiting' && myEntry) {
    const waitMinutes = Math.floor(
      (Date.now() - new Date(myEntry.joined_at).getTime()) / 60000
    );

    return (
      <PageWrapper>
        <div className="w-full max-w-sm mx-auto">
          <div className="text-center mb-6">
            <h1 className="text-lg font-semibold text-zinc-900">{business?.name}</h1>
            <p className="text-sm text-zinc-500">You&apos;re in the queue</p>
          </div>

          <Card className="overflow-hidden">
            <div className="bg-zinc-900 p-6 text-center text-white">
              <p className="text-xs uppercase tracking-wider text-zinc-400">Your Ticket</p>
              <p className="mt-1 font-mono text-5xl font-bold">{myEntry.ticket_number}</p>
            </div>
            <CardContent className="p-6">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="text-xs text-zinc-500">Position</p>
                  <p className="mt-1 text-lg font-semibold text-zinc-900">
                    {getPositionText(position)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Wait Time</p>
                  <p className="mt-1 text-lg font-semibold text-zinc-900">
                    {formatWaitTime(waitMinutes)}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-lg bg-blue-50 p-3 text-center text-sm text-blue-700">
                Keep this page open. You&apos;ll be notified when it&apos;s your turn.
              </div>
            </CardContent>
          </Card>

          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Live — updates automatically
          </div>
        </div>
        <ViralFooter />
      </PageWrapper>
    );
  }

  // ─── JOIN VIEW ───
  return (
    <PageWrapper>
      <div className="w-full max-w-sm mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-zinc-900">{business?.name}</h1>
          <p className="mt-1 text-zinc-500">Join the queue</p>
          {totalWaiting > 0 && (
            <Badge variant="secondary" className="mt-2">
              <Users className="mr-1 h-3 w-3" />
              {totalWaiting} {totalWaiting === 1 ? 'person' : 'people'} waiting
            </Badge>
          )}
        </div>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Your Name (optional)
              </label>
              <Input
                placeholder="Enter your name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Party Size
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setPartySize(Math.max(1, partySize - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-300 hover:bg-zinc-50 transition-colors"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-12 text-center text-xl font-semibold">{partySize}</span>
                <button
                  onClick={() => setPartySize(Math.min(20, partySize + 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-300 hover:bg-zinc-50 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3">{error}</p>
            )}

            <Button
              onClick={handleJoin}
              loading={joining}
              className="w-full"
              size="xl"
            >
              Join Queue
            </Button>
          </CardContent>
        </Card>
      </div>
      <ViralFooter />
    </PageWrapper>
  );
}

function PageWrapper({
  children,
  className = 'bg-zinc-50',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-h-screen flex-col items-center justify-center p-4 ${className}`}>
      {children}
    </div>
  );
}

function ViralFooter() {
  return (
    <div className="mt-8 text-center">
      <a
        href="/"
        className="text-xs text-zinc-400 hover:text-zinc-600 transition-colors"
      >
        Powered by <span className="font-semibold">Q-Flow</span> — Get 1 Month Free
      </a>
    </div>
  );
}
