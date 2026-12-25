export type UserRole = 'student' | 'mentor';

export interface Mentor {
  id: string;
  name: string;
  username?: string;
  title?: string | null;
  company?: string | null;
  avatarUrl: string;
  headline?: string | null;
  bio?: string | null;
  skills: string[];
  experienceYears?: number | null;
  education?: { degree: string; school: string; year: string }[];
  rating?: number | null;
  reviewsCount?: number | null;
  sessionsCompleted?: number | null;
  hourlyRate?: number | null;
  timezone?: string | null;
  languages?: string[];
  isFeatured?: boolean;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  graduationYear: number;
  avatarUrl: string;
}

export type SessionStatus = 'upcoming' | 'accepted' | 'completed' | 'requested' | 'cancelled';

export interface MentorshipSession {
  id: string;
  mentorId: string;
  studentId: string;
  mentorName: string;
  studentName: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes: number;
  status: SessionStatus;
}

export interface AvailabilitySlot {
  day: string;
  slots: string[];
}

export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  initials: string;
}

export interface BookingRequest {
  id: string;
  studentName: string;
  studentEmail: string;
  topic: string;
  message: string;
  requestedDate: string;
  requestedTime: string;
  durationMinutes: number;
}

export interface ChatMessage {
  id: string;
  author: string;
  role: 'mentor' | 'student';
  text: string;
  time: string;
}

export interface CodeFile {
  name: string;
  language: string;
  content: string;
}
