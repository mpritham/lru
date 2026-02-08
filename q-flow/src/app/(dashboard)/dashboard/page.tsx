'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { QueueKanban } from '@/components/dashboard/queue-kanban';
import { ManualAddModal } from '@/components/dashboard/manual-add-modal';
import { UpgradeModal } from '@/components/dashboard/upgrade-modal';
import { InventoryTab } from '@/components/dashboard/inventory-tab';
import { PhoneVerifyModal } from '@/components/auth/phone-verify-modal';
import { useQueueRealtime } from '@/hooks/use-queue-realtime';
import { useQueueStore } from '@/store/queue-store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FREE_TIER_LIMIT } from '@/lib/constants';
import {
  LayoutDashboard, QrCode, Settings, Tv, LogOut, Users, TrendingUp, Clock,
} from 'lucide-react';
import type { Business, UserProfile } from '@/types/database';

type Tab = 'queue' | 'inventory' | 'settings';

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [business, setBusiness] = useState<Business | null>(null);
  const [, setProfile] = useState<UserProfile | null>(null);
  const [userId, setUserId] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('queue');
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showPhoneVerify, setShowPhoneVerify] = useState(false);
  const [loading, setLoading] = useState(true);

  const { getWaitingCount, getServingCount } = useQueueStore();

  // Load business data
  useEffect(() => {
    const loadData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      setUserId(user.id);

      const bizResult = await supabase
        .from('businesses')
        .select('*')
        .eq('owner_id', user.id)
        .single();

      const profileResult = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (bizResult.data) {
        setBusiness(bizResult.data as Business);

        // Check if phone verification needed
        if (!(bizResult.data as Business).phone_verified && searchParams.get('onboarding') === 'true') {
          setShowPhoneVerify(true);
        }

        // Check if soft lock should activate
        if (
          (bizResult.data as Business).subscription_status === 'free' &&
          (bizResult.data as Business).total_customers_served >= FREE_TIER_LIMIT
        ) {
          setShowUpgrade(true);
        }
      }

      if (profileResult.data) {
        setProfile(profileResult.data as UserProfile);
      }

      setLoading(false);
    };

    loadData();
  }, [supabase, router, searchParams]);

  // Realtime queue updates
  useQueueRealtime(business?.id || '');

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-xl font-semibold">No Business Found</h1>
          <p className="mt-2 text-zinc-500">Please complete your account setup.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-zinc-50">
      {/* Sidebar */}
      <aside className="hidden w-64 border-r bg-white lg:block">
        <div className="flex h-full flex-col">
          <div className="border-b p-4">
            <h1 className="text-xl font-bold tracking-tight text-zinc-900">Q-Flow</h1>
            <p className="mt-0.5 text-sm text-zinc-500 truncate">{business.name}</p>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            <SidebarItem
              icon={LayoutDashboard}
              label="Live Queue"
              active={activeTab === 'queue'}
              onClick={() => setActiveTab('queue')}
            />
            <SidebarItem
              icon={QrCode}
              label="QR Stands"
              active={activeTab === 'inventory'}
              onClick={() => setActiveTab('inventory')}
            />
            <SidebarItem
              icon={Settings}
              label="Settings"
              active={activeTab === 'settings'}
              onClick={() => setActiveTab('settings')}
            />
            <hr className="my-2" />
            <a
              href={`/display/${business.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 transition-colors"
            >
              <Tv className="h-4 w-4" />
              TV Display Mode
            </a>
          </nav>

          <div className="border-t p-3">
            <div className="flex items-center justify-between mb-2 px-3">
              <span className="text-xs text-zinc-400">Plan</span>
              <Badge variant={business.subscription_status === 'pro' ? 'success' : 'secondary'}>
                {business.subscription_status === 'pro' ? 'Pro' : 'Free'}
              </Badge>
            </div>
            {business.subscription_status === 'free' && (
              <div className="mx-3 mb-2">
                <div className="flex justify-between text-xs text-zinc-500 mb-1">
                  <span>{business.total_customers_served} / {FREE_TIER_LIMIT}</span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-100">
                  <div
                    className="h-1.5 rounded-full bg-zinc-900 transition-all"
                    style={{
                      width: `${Math.min((business.total_customers_served / FREE_TIER_LIMIT) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-100 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Mobile Header */}
        <header className="border-b bg-white p-4 lg:hidden">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold">Q-Flow</h1>
            <div className="flex gap-1">
              {(['queue', 'inventory', 'settings'] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    activeTab === tab
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="p-4 lg:p-6">
          {/* Stats Bar */}
          {activeTab === 'queue' && (
            <div className="mb-6 grid grid-cols-3 gap-3">
              <StatCard icon={Users} label="Waiting" value={getWaitingCount()} />
              <StatCard icon={Clock} label="Serving" value={getServingCount()} />
              <StatCard icon={TrendingUp} label="Served Today" value={business.total_customers_served} />
            </div>
          )}

          {/* Tab Content */}
          {activeTab === 'queue' && (
            <QueueKanban businessId={business.id} onManualAdd={() => setShowManualAdd(true)} />
          )}
          {activeTab === 'inventory' && <InventoryTab businessId={business.id} />}
          {activeTab === 'settings' && (
            <div className="max-w-2xl">
              <h2 className="text-lg font-semibold mb-4">Business Settings</h2>
              <div className="space-y-4 rounded-xl border bg-white p-6">
                <div>
                  <label className="text-sm font-medium text-zinc-700">Business Name</label>
                  <p className="text-zinc-900">{business.name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Queue URL</label>
                  <p className="font-mono text-sm text-blue-600">
                    {typeof window !== 'undefined' ? window.location.origin : ''}/q/{business.slug}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Phone Verified</label>
                  <p>
                    <Badge variant={business.phone_verified ? 'success' : 'warning'}>
                      {business.phone_verified ? 'Verified' : 'Not Verified'}
                    </Badge>
                  </p>
                  {!business.phone_verified && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setShowPhoneVerify(true)}
                    >
                      Verify Phone
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <ManualAddModal
        open={showManualAdd}
        onClose={() => setShowManualAdd(false)}
        businessId={business.id}
      />
      <UpgradeModal
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        businessId={business.id}
        userId={userId}
      />
      <PhoneVerifyModal
        open={showPhoneVerify}
        onClose={() => setShowPhoneVerify(false)}
        onVerified={() => setBusiness({ ...business, phone_verified: true })}
        businessId={business.id}
      />
    </div>
  );
}

function SidebarItem({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        active
          ? 'bg-zinc-900 text-white'
          : 'text-zinc-600 hover:bg-zinc-100'
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="flex items-center gap-2 text-zinc-500">
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-1 text-2xl font-bold text-zinc-900">{value}</p>
    </div>
  );
}
