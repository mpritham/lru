import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Q-Flow</h1>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 bg-zinc-50">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center rounded-full border bg-white px-3 py-1 text-xs font-medium text-zinc-600">
            No credit card required
          </div>
          <h2 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl">
            Queue Management,
            <br />
            <span className="text-zinc-400">Simplified.</span>
          </h2>
          <p className="mt-4 text-lg text-zinc-500 max-w-lg mx-auto">
            Give your customers a seamless waiting experience. Real-time updates,
            QR code check-in, and a beautiful TV display — all in one platform.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-xl bg-zinc-900 px-8 text-sm font-medium text-white hover:bg-zinc-800 transition-colors shadow-sm"
            >
              Start Free Trial
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl border border-zinc-300 bg-white px-8 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Features Grid */}
        <div className="mx-auto mt-20 grid max-w-4xl gap-6 sm:grid-cols-3 px-4">
          <FeatureCard
            title="QR Code Check-In"
            description="Customers scan a physical QR stand to join your queue instantly. No app download needed."
          />
          <FeatureCard
            title="Real-Time Updates"
            description="Live queue status on any device. Customers get notified with vibration when it's their turn."
          />
          <FeatureCard
            title="TV Display Mode"
            description="High-contrast, large-number display for your lobby. Shows serving and waiting tickets."
          />
        </div>

        {/* Pricing hint */}
        <div className="mt-16 text-center">
          <p className="text-sm text-zinc-400">
            Free up to 50 customers served.{' '}
            <span className="font-semibold text-zinc-600">Pro at $49/month</span>{' '}
            for unlimited.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white px-4 py-6 text-center text-sm text-zinc-400">
        Q-Flow — Queue Management SaaS
      </footer>
    </div>
  );
}

function FeatureCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border bg-white p-6">
      <h3 className="font-semibold text-zinc-900">{title}</h3>
      <p className="mt-2 text-sm text-zinc-500 leading-relaxed">{description}</p>
    </div>
  );
}
