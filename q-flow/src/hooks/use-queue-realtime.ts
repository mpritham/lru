'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useQueueStore } from '@/store/queue-store';
import type { QueueEntry } from '@/types/database';

export function useQueueRealtime(businessId: string) {
  const { setEntries, updateEntry, addEntry, removeEntry } = useQueueStore();

  useEffect(() => {
    const supabase = createClient();

    // Initial fetch
    const fetchQueue = async () => {
      const { data } = await supabase
        .from('queues')
        .select('*')
        .eq('business_id', businessId)
        .in('status', ['waiting', 'serving'])
        .order('joined_at', { ascending: true });

      if (data) setEntries(data);
    };

    fetchQueue();

    // Realtime subscription
    const channel = supabase
      .channel(`queue:${businessId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'queues',
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          addEntry(payload.new as QueueEntry);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'queues',
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          const updated = payload.new as QueueEntry;
          if (updated.status === 'completed' || updated.status === 'no_show' || updated.status === 'skipped') {
            removeEntry(updated.id);
          } else {
            updateEntry(updated.id, updated);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [businessId, setEntries, updateEntry, addEntry, removeEntry]);
}
