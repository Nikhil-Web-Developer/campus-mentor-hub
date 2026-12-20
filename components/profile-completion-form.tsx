'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ProfileCompletionFormProps {
  firstName: string;
  lastName: string;
}

export function ProfileCompletionForm({
  firstName: initialFirstName,
  lastName: initialLastName,
}: ProfileCompletionFormProps) {
  const { isLoaded, user } = useUser();
  const router = useRouter();
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName.trim();
    if (!trimmedFirstName || !trimmedLastName) {
      setError('Enter both your first and last name.');
      return;
    }
    if (!user) return;

    setIsSaving(true);
    setError(null);
    try {
      await user.update({
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
      });
      router.replace('/auth/redirect');
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'We could not save your name. Please try again.'
      );
      setIsSaving(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1.5">
        <Label htmlFor="first-name">First name</Label>
        <Input
          id="first-name"
          name="firstName"
          autoComplete="given-name"
          required
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="last-name">Last name</Label>
        <Input
          id="last-name"
          name="lastName"
          autoComplete="family-name"
          required
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </div>
      {error && (
        <p className="text-sm text-red-700" role="alert">
          Could not update your profile: {error}
        </p>
      )}
      {!user && isLoaded && (
        <p className="text-sm text-red-700" role="alert">
          Your session expired. Please sign in again.
        </p>
      )}
      <Button className="w-full" type="submit" disabled={!isLoaded || !user || isSaving}>
        {isSaving ? 'Saving…' : 'Continue'}
      </Button>
    </form>
  );
}
