import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isAdmin } from '@/lib/constants';
import { AssignmentScreen } from '@/components/inventory/assignment-screen';

interface Props {
  params: { code: string };
}

export default async function ScanPage({ params }: Props) {
  const supabase = createServerSupabaseClient();

  // ─── Look up the QR code ───
  const { data: qr, error } = await supabase
    .from('qr_inventory')
    .select('*, business:businesses(id, name, slug)')
    .eq('short_code', params.code)
    .single();

  if (error || !qr) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-zinc-900">Invalid QR Code</h1>
          <p className="mt-2 text-zinc-500">This Q-Flow code does not exist.</p>
        </div>
      </div>
    );
  }

  // ─── Scenario C: Disabled ───
  if (qr.status === 'disabled') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
            <svg className="h-8 w-8 text-zinc-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-zinc-900">Code Deactivated</h1>
          <p className="mt-2 text-zinc-500">This Q-Flow stand has been deactivated.</p>
        </div>
      </div>
    );
  }

  // ─── Scenario B: Active (has linked business) → Redirect to queue ───
  if (qr.status === 'active' && qr.linked_business_id && qr.business) {
    const business = Array.isArray(qr.business) ? qr.business[0] : qr.business;
    redirect(`/q/${business.slug}`);
  }

  // ─── Scenario A: Unclaimed ───
  const { data: { user } } = await supabase.auth.getUser();

  // If admin: show assignment screen
  if (user && isAdmin(user.id)) {
    // Fetch all businesses for the dropdown
    const { data: businesses } = await supabase
      .from('businesses')
      .select('id, name, slug')
      .order('name');

    return (
      <AssignmentScreen
        shortCode={params.code}
        businesses={businesses || []}
        userId={user.id}
      />
    );
  }

  // Not admin: show "not active" error
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
          <svg className="h-8 w-8 text-amber-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-zinc-900">Stand Not Active</h1>
        <p className="mt-2 text-zinc-500">This Q-Flow stand is not yet active. Please contact the business.</p>
      </div>
    </div>
  );
}
