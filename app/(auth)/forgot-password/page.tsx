'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  return (
    <div>
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to login
      </Link>

      {sent ? (
        <div className="mt-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
            <MailCheck className="h-7 w-7" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">
            Check your inbox
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            If an account exists for that email, we sent a link to reset your password.
            It expires in 30 minutes.
          </p>
          <Button variant="outline" className="mt-6 bg-white" asChild>
            <Link href="/login">Return to login</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Reset your password
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter the email you signed up with and we will send you a reset link.
          </p>
          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@university.edu" required />
            </div>
            <Button type="submit" className="w-full" size="lg">
              Send reset link
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
