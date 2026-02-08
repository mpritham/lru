import { create } from 'zustand';
import type { QueueEntry, QueueStatus } from '@/types/database';

interface QueueState {
  entries: QueueEntry[];
  setEntries: (entries: QueueEntry[]) => void;
  addEntry: (entry: QueueEntry) => void;
  updateEntry: (id: string, updates: Partial<QueueEntry>) => void;
  removeEntry: (id: string) => void;
  getByStatus: (status: QueueStatus) => QueueEntry[];
  getWaitingCount: () => number;
  getServingCount: () => number;
}

export const useQueueStore = create<QueueState>((set, get) => ({
  entries: [],

  setEntries: (entries) => set({ entries }),

  addEntry: (entry) =>
    set((state) => ({
      entries: [...state.entries, entry],
    })),

  updateEntry: (id, updates) =>
    set((state) => ({
      entries: state.entries.map((e) =>
        e.id === id ? { ...e, ...updates } : e
      ),
    })),

  removeEntry: (id) =>
    set((state) => ({
      entries: state.entries.filter((e) => e.id !== id),
    })),

  getByStatus: (status) => get().entries.filter((e) => e.status === status),

  getWaitingCount: () => get().entries.filter((e) => e.status === 'waiting').length,

  getServingCount: () => get().entries.filter((e) => e.status === 'serving').length,
}));
