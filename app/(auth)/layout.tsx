import Link from 'next/link';
import { Landmark } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen min-w-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Left brand panel */}
      <div className="relative hidden min-w-0 flex-col justify-between bg-primary p-10 lg:flex">
        <div className="grid-bg absolute inset-0 opacity-15" />
        <Link href="/" className="relative flex items-center gap-2 text-primary-foreground">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-foreground/15">
            <Landmark className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <span className="font-display text-xl font-semibold">Office Hours</span>
        </Link>
        <div className="relative">
          <h2 className="max-w-md font-display text-3xl font-semibold leading-snug text-primary-foreground">
            One-on-one mentorship that meets you where you are.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-foreground/75">
            Private video sessions, shared code editing, and chat — all in one room.
            Join 2,400+ students learning from mentors at Google, Stripe, Spotify and more.
          </p>
          <p className="relative mt-2 text-xs text-primary-foreground/60">
            Sample data: community figures are illustrative.
          </p>
        </div>
        <p className="relative text-xs text-primary-foreground/60">
          © {new Date().getFullYear()} Office Hours
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between p-4 lg:justify-end">
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Landmark className="h-4.5 w-4.5" strokeWidth={2.2} />
            </span>
            <span className="font-display text-lg font-semibold text-foreground">Office Hours</span>
          </Link>
          <span className="text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-accent hover:underline">
              Log in
            </Link>
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-8">
          <div className="w-full min-w-0 max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}
