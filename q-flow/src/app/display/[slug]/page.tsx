'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import type { Business, QueueEntry } from '@/types/database';

export default function TVDisplayPage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();

  const [business, setBusiness] = useState<Business | null>(null);
  const [waiting, setWaiting] = useState<QueueEntry[]>([]);
  const [serving, setServing] = useState<QueueEntry[]>([]);
  const [time, setTime] = useState(new Date());

  const fetchQueue = useCallback(async (businessId: string) => {
    const { data } = await supabase
      .from('queues')
      .select('*')
      .eq('business_id', businessId)
      .in('status', ['waiting', 'serving'])
      .order('joined_at', { ascending: true });

    if (data) {
      setWaiting(data.filter((e: QueueEntry) => e.status === 'waiting'));
      setServing(data.filter((e: QueueEntry) => e.status === 'serving'));
    }
  }, [supabase]);

  // Load business and queue
  useEffect(() => {
    const loadData = async () => {
      const { data: biz } = await supabase
        .from('businesses')
        .select('*')
        .eq('slug', slug)
        .single();

      if (biz) {
        setBusiness(biz);
        fetchQueue(biz.id);
      }
    };
    loadData();
  }, [slug, supabase, fetchQueue]);

  // Realtime subscription
  useEffect(() => {
    if (!business) return;

    const channel = supabase
      .channel(`tv-display:${business.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queues',
          filter: `business_id=eq.${business.id}`,
        },
        () => {
          fetchQueue(business.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [business, supabase, fetchQueue]);

  // Clock
  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (!business) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-white" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-zinc-950 text-white">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-zinc-800 px-8 py-4">
        <div>
          <h1 className="text-2xl font-bold">{business.name}</h1>
          <p className="text-sm text-zinc-400">Queue Display</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-3xl font-light">
            {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="text-xs text-zinc-500">
            {waiting.length} waiting
          </p>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Now Serving — Large Left Panel */}
        <div className="flex w-1/2 flex-col border-r border-zinc-800 p-8">
          <h2 className="mb-6 text-lg font-semibold text-emerald-400 uppercase tracking-wider">
            Now Serving
          </h2>
          <div className="flex flex-1 flex-col justify-center gap-4">
            <AnimatePresence mode="popLayout">
              {serving.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 50 }}
                  className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-8 text-center"
                >
                  <p className="font-mono text-7xl font-bold text-emerald-400">
                    {entry.ticket_number}
                  </p>
                  {entry.customer_name && (
                    <p className="mt-2 text-xl text-emerald-300">{entry.customer_name}</p>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {serving.length === 0 && (
              <div className="text-center text-zinc-600">
                <p className="text-2xl">No one being served</p>
              </div>
            )}
          </div>
        </div>

        {/* Waiting List — Right Panel */}
        <div className="flex w-1/2 flex-col p-8">
          <h2 className="mb-6 text-lg font-semibold text-zinc-400 uppercase tracking-wider">
            Waiting
          </h2>
          <div className="flex-1 overflow-auto">
            <div className="grid grid-cols-2 gap-3">
              <AnimatePresence mode="popLayout">
                {waiting.slice(0, 20).map((entry, index) => (
                  <motion.div
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-2xl font-bold text-white">
                        {entry.ticket_number}
                      </span>
                      <span className="text-sm text-zinc-500">#{index + 1}</span>
                    </div>
                    {entry.customer_name && (
                      <p className="mt-1 text-sm text-zinc-400 truncate">{entry.customer_name}</p>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {waiting.length === 0 && (
              <div className="flex h-full items-center justify-center text-zinc-600">
                <p className="text-xl">Queue is empty</p>
              </div>
            )}
            {waiting.length > 20 && (
              <p className="mt-4 text-center text-zinc-500">
                +{waiting.length - 20} more
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-zinc-800 px-8 py-3 text-center text-sm text-zinc-600">
        Powered by Q-Flow
      </footer>
    </div>
  );
}
