import Link from 'next/link';
import { BadgeCheck, Clock, MapPin, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Mentor } from '@/lib/types';

interface MentorCardProps {
  mentor: Mentor;
}

export function MentorCard({ mentor }: MentorCardProps) {
  const initials = mentor.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/5">
      <CardContent className="flex flex-1 flex-col p-6">
        <div className="flex items-start gap-4">
          <Avatar className="h-16 w-16 border-2 border-border">
            <AvatarImage src={mentor.avatarUrl} alt={mentor.name} />
            <AvatarFallback className="bg-primary/10 font-display text-lg text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1 truncate font-display text-base font-semibold text-foreground">
              {mentor.name}
              <BadgeCheck className="h-4 w-4 shrink-0 text-accent" />
            </h3>
            <p className="truncate text-sm text-muted-foreground">
              {mentor.title} · {mentor.company}
            </p>
            <div className="mt-1 flex items-center gap-1 text-sm">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              <span className="font-semibold text-foreground">{mentor.rating.toFixed(1)}</span>
              <span className="text-muted-foreground">({mentor.reviewsCount})</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {mentor.skills.slice(0, 3).map((skill) => (
            <Badge key={skill} variant="secondary" className="font-normal">
              {skill}
            </Badge>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {mentor.timezone}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {mentor.experienceYears} yrs
          </span>
        </div>
      </CardContent>
      <CardFooter className="justify-between border-t border-border bg-muted/50 py-4">
        <div>
          <span className="font-display text-lg font-semibold text-foreground">
            ${mentor.hourlyRate}
          </span>
          <span className="text-sm text-muted-foreground"> / hour</span>
        </div>
        <Button size="sm" asChild>
          <Link href={`/mentors/${mentor.id}`}>View profile</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
