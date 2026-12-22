'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MentorCard } from '@/components/mentor-card';
import { Input } from '@/components/ui/input';
import type { Mentor } from '@/lib/types';

export function MentorDirectory({
  mentors,
  error,
}: {
  mentors: Mentor[];
  error: string | null;
}) {
  const [query, setQuery] = useState('');
  const filteredMentors = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return mentors;

    return mentors.filter((mentor) =>
      [
        mentor.name,
        mentor.title ?? '',
        mentor.company ?? '',
        mentor.headline ?? '',
        mentor.bio ?? '',
        ...mentor.skills,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [mentors, query]);

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, company, role, or skill"
          aria-label="Search mentors"
          className="pl-9"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-sm text-destructive">
          Mentors could not be loaded. {error}
        </p>
      ) : filteredMentors.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMentors.map((mentor) => (
            <MentorCard key={mentor.id} mentor={mentor} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {mentors.length === 0
            ? 'No mentors have been approved yet.'
            : 'No mentors match your search. Try another keyword.'}
        </p>
      )}
    </div>
  );
}
