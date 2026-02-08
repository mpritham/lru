import { SignupForm } from '@/components/auth/signup-form';

export const dynamic = 'force-dynamic';

export default function SignupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Q-Flow</h1>
          <p className="mt-1 text-zinc-500">Start managing queues in minutes.</p>
        </div>
        <SignupForm />
      </div>
    </div>
  );
}
