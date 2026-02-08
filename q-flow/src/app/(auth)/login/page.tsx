import { LoginForm } from '@/components/auth/login-form';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Q-Flow</h1>
          <p className="mt-1 text-zinc-500">Queue Management, Simplified.</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
