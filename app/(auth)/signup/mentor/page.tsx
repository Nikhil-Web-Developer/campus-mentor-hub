'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

const expertiseAreas = [
  'Software Engineering',
  'Product Management',
  'UX Design',
  'Data Science',
  'Entrepreneurship',
  'Other',
];

export default function MentorSignupPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (area: string) =>
    setSelected((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        Apply as a mentor
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Tell us about your experience. We review every application within 2 business days.
      </p>

      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitting(true);
          router.push('/dashboard/mentor');
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="first-name">First name</Label>
            <Input id="first-name" placeholder="Jordan" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="last-name">Last name</Label>
            <Input id="last-name" placeholder="Lee" required />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" placeholder="jordan@company.com" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="title">Current title</Label>
            <Input id="title" placeholder="Senior Engineer" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="company">Company</Label>
            <Input id="company" placeholder="Acme Inc." required />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="years">Years of experience</Label>
          <Input id="years" type="number" min={1} placeholder="6" required />
        </div>
        <div className="space-y-1.5">
          <Label>Areas you can mentor in</Label>
          <div className="flex flex-wrap gap-2">
            {expertiseAreas.map((area) => {
              const active = selected.includes(area);
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => toggle(area)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-white text-muted-foreground hover:border-primary/50'
                  }`}
                >
                  {active && <Check className="h-3 w-3" />}
                  {area}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bio">Short bio</Label>
          <textarea
            id="bio"
            rows={4}
            placeholder="What do you want to help students with?"
            className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
              required
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit application'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Mentors keep 85% of session fees. Payouts go out weekly.
        </p>
      </form>

      <div className="my-6 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Looking for a mentor instead?{' '}
        <Link href="/signup/student" className="font-medium text-accent hover:underline">
          Sign up as a student
        </Link>
      </p>
    </div>
  );
}
