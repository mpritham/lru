'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Users, MoreHorizontal, UserCheck, UserX, SkipForward, Plus } from 'lucide-react';
import { useQueueStore } from '@/store/queue-store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatWaitTime } from '@/lib/utils';
import type { QueueEntry } from '@/types/database';

interface QueueKanbanProps {
  businessId: string;
  onManualAdd: () => void;
}

export function QueueKanban({ businessId, onManualAdd }: QueueKanbanProps) {
  const { entries } = useQueueStore();
  const waiting = entries.filter((e) => e.status === 'waiting');
  const serving = entries.filter((e) => e.status === 'serving');

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Waiting Column */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-zinc-900">Waiting</h3>
            <Badge variant="secondary">{waiting.length}</Badge>
          </div>
          <Button variant="outline" size="sm" onClick={onManualAdd}>
            <Plus className="mr-1 h-3 w-3" />
            Manual Add
          </Button>
        </div>
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {waiting.map((entry, index) => (
              <QueueCard
                key={entry.id}
                entry={entry}
                position={index}
                businessId={businessId}
              />
            ))}
          </AnimatePresence>
          {waiting.length === 0 && (
            <div className="rounded-lg border-2 border-dashed border-zinc-200 p-8 text-center text-sm text-zinc-400">
              No one waiting
            </div>
          )}
        </div>
      </div>

      {/* Serving Column */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <h3 className="font-semibold text-zinc-900">Now Serving</h3>
          <Badge variant="success">{serving.length}</Badge>
        </div>
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {serving.map((entry) => (
              <QueueCard
                key={entry.id}
                entry={entry}
                businessId={businessId}
                isServing
              />
            ))}
          </AnimatePresence>
          {serving.length === 0 && (
            <div className="rounded-lg border-2 border-dashed border-zinc-200 p-8 text-center text-sm text-zinc-400">
              No one being served
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QueueCard({
  entry,
  position,
  businessId,
  isServing = false,
}: {
  entry: QueueEntry;
  position?: number;
  businessId: string;
  isServing?: boolean;
}) {
  const [loading, setLoading] = useState<string | null>(null);
  const [showActions, setShowActions] = useState(false);

  const waitMinutes = Math.floor(
    (Date.now() - new Date(entry.joined_at).getTime()) / 60000
  );

  const updateStatus = async (status: string) => {
    setLoading(status);
    try {
      await fetch('/api/queue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entryId: entry.id, status, businessId }),
      });
    } catch {
      // Error handling
    } finally {
      setLoading(null);
      setShowActions(false);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      transition={{ type: 'spring', damping: 20 }}
    >
      <Card className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl font-mono text-lg font-bold ${
              isServing ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-700'
            }`}>
              {entry.ticket_number}
            </div>
            <div>
              <p className="font-medium text-zinc-900">
                {entry.customer_name || `Guest ${entry.ticket_number}`}
              </p>
              <div className="mt-0.5 flex items-center gap-3 text-xs text-zinc-500">
                <span className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {entry.party_size}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatWaitTime(waitMinutes)}
                </span>
                {position !== undefined && (
                  <Badge variant="outline" className="text-[10px]">#{position + 1}</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {!isServing && (
              <Button
                variant="success"
                size="sm"
                loading={loading === 'serving'}
                onClick={() => updateStatus('serving')}
              >
                <UserCheck className="mr-1 h-3 w-3" />
                Serve
              </Button>
            )}
            {isServing && (
              <Button
                variant="default"
                size="sm"
                loading={loading === 'completed'}
                onClick={() => updateStatus('completed')}
              >
                Done
              </Button>
            )}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setShowActions(!showActions)}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
              {showActions && (
                <div className="absolute right-0 top-full z-10 mt-1 w-40 rounded-lg border bg-white py-1 shadow-lg">
                  <button
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-zinc-50"
                    onClick={() => updateStatus('no_show')}
                  >
                    <UserX className="h-4 w-4 text-red-500" />
                    No Show
                  </button>
                  <button
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-zinc-50"
                    onClick={() => updateStatus('skipped')}
                  >
                    <SkipForward className="h-4 w-4 text-amber-500" />
                    Skip
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
